import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.module';
import { hashToken } from '../../guards/auth.guard';
import { generateBase32Secret, verifyTotpCode } from './totp.util';
import type { PermissionCode } from '@prompttoinvoice/config';
import type { AuthUser, OrganizationSummary } from '@prompttoinvoice/shared-types';

const BCRYPT_ROUNDS = 12;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async register(
    input: {
      email: string;
      password: string;
      firstName: string;
      lastName: string;
      organizationName?: string;
    },
    meta: { ipAddress?: string; userAgent?: string },
  ) {
    const email = input.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    const verifyToken = randomBytes(32).toString('hex');
    const orgName = input.organizationName?.trim() || `${input.firstName}'s Workspace`;
    const baseSlug = orgName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50);
    const slug = `${baseSlug || 'workspace'}-${randomBytes(3).toString('hex')}`;

    const ownerRole = await this.prisma.role.findFirst({
      where: { organizationId: null, name: 'OWNER' },
    });
    const starterPlan = await this.prisma.plan.findUnique({ where: { code: 'STARTER' } });

    const result = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          firstName: input.firstName.trim(),
          lastName: input.lastName.trim(),
          emailVerified: false,
          emailVerifyToken: hashToken(verifyToken),
          emailVerifyExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });

      const org = await tx.organization.create({
        data: { name: orgName, slug },
      });

      let roleId = ownerRole?.id;
      if (!roleId) {
        const createdRole = await tx.role.create({
          data: { name: 'OWNER', isSystem: true, description: 'System OWNER role' },
        });
        roleId = createdRole.id;
      }

      await tx.organizationMember.create({
        data: {
          organizationId: org.id,
          userId: user.id,
          roleId,
        },
      });

      if (starterPlan) {
        await tx.subscription.create({
          data: {
            organizationId: org.id,
            planId: starterPlan.id,
            status: 'ACTIVE',
            currentPeriodStart: new Date(),
            currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          },
        });
      }

      const rawSessionToken = randomBytes(32).toString('hex');
      const ttlHours = Number(process.env.SESSION_TTL_HOURS || 168);
      await tx.userSession.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(rawSessionToken),
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          expiresAt: new Date(Date.now() + ttlHours * 60 * 60 * 1000),
        },
      });

      return { user, org, rawSessionToken };
    });

    await this.audit.log({
      organizationId: result.org.id,
      userId: result.user.id,
      action: 'AUTH_REGISTER',
      resourceType: 'User',
      resourceId: result.user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    const organizations = await this.getUserOrganizations(result.user.id);
    return {
      sessionToken: result.rawSessionToken,
      verificationTokenDevOnly: process.env.NODE_ENV !== 'production' ? verifyToken : undefined,
      user: this.toAuthUser(result.user),
      organizations,
    };
  }

  async login(
    input: { email: string; password: string; totpCode?: string },
    meta: { ipAddress?: string; userAgent?: string },
  ) {
    const email = input.email.toLowerCase().trim();
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const validPassword = await bcrypt.compare(input.password, user.passwordHash);
    if (!validPassword) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.mfaEnabled && user.mfaSecret) {
      if (!input.totpCode) {
        throw new UnauthorizedException({
          code: 'MFA_REQUIRED',
          message: 'Two-factor authentication code is required',
        });
      }
      if (!verifyTotpCode(user.mfaSecret, input.totpCode)) {
        throw new UnauthorizedException('Invalid two-factor authentication code');
      }
    }

    const rawSessionToken = randomBytes(32).toString('hex');
    const ttlHours = Number(process.env.SESSION_TTL_HOURS || 168);

    await this.prisma.userSession.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(rawSessionToken),
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        expiresAt: new Date(Date.now() + ttlHours * 60 * 60 * 1000),
      },
    });

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await this.audit.log({
      userId: user.id,
      action: 'AUTH_LOGIN',
      resourceType: 'User',
      resourceId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    const organizations = await this.getUserOrganizations(user.id);
    return {
      sessionToken: rawSessionToken,
      user: this.toAuthUser(user),
      organizations,
    };
  }

  async logout(sessionId: string, userId: string): Promise<void> {
    await this.prisma.userSession.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await this.audit.log({
      userId,
      action: 'AUTH_LOGOUT',
      resourceType: 'UserSession',
      resourceId: sessionId,
    });
  }

  async verifyEmail(token: string) {
    const user = await this.prisma.user.findFirst({
      where: {
        emailVerifyToken: hashToken(token),
        emailVerifyExpires: { gt: new Date() },
      },
    });
    if (!user) {
      throw new BadRequestException('Invalid or expired verification token');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerified: true,
        emailVerifyToken: null,
        emailVerifyExpires: null,
      },
    });

    return { verified: true };
  }

  async forgotPassword(email: string) {
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });
    if (!user) {
      return { sent: true };
    }
    const resetToken = randomBytes(32).toString('hex');
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordResetToken: hashToken(resetToken),
        passwordResetExpires: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    return {
      sent: true,
      resetTokenDevOnly: process.env.NODE_ENV !== 'production' ? resetToken : undefined,
    };
  }

  async resetPassword(token: string, newPassword: string) {
    const user = await this.prisma.user.findFirst({
      where: {
        passwordResetToken: hashToken(token),
        passwordResetExpires: { gt: new Date() },
      },
    });
    if (!user) {
      throw new BadRequestException('Invalid or expired password reset token');
    }

    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          passwordResetToken: null,
          passwordResetExpires: null,
        },
      }),
      this.prisma.userSession.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    return { reset: true };
  }

  async setupMfa(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const secret = generateBase32Secret();
    await this.prisma.user.update({
      where: { id: userId },
      data: { mfaSecret: secret },
    });
    const otpauthUrl = `otpauth://totp/PromptToInvoice:${encodeURIComponent(user.email)}?secret=${secret}&issuer=PromptToInvoice`;
    return { secret, otpauthUrl };
  }

  async enableMfa(userId: string, code: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!user.mfaSecret || !verifyTotpCode(user.mfaSecret, code)) {
      throw new BadRequestException('Invalid TOTP verification code');
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: { mfaEnabled: true },
    });
    return { mfaEnabled: true };
  }

  async disableMfa(userId: string, code: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!user.mfaSecret || !verifyTotpCode(user.mfaSecret, code)) {
      throw new BadRequestException('Invalid TOTP verification code');
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: { mfaEnabled: false, mfaSecret: null },
    });
    return { mfaEnabled: false };
  }

  async listSessions(userId: string) {
    return this.prisma.userSession.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      select: {
        id: true,
        ipAddress: true,
        userAgent: true,
        createdAt: true,
        expiresAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async revokeSession(userId: string, sessionId: string) {
    await this.prisma.userSession.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { revoked: true };
  }

  async getUserOrganizations(userId: string): Promise<OrganizationSummary[]> {
    const memberships = await this.prisma.organizationMember.findMany({
      where: { userId },
      include: {
        organization: true,
        role: {
          include: {
            permissions: {
              include: { permission: true },
            },
          },
        },
      },
    });

    return memberships.map((m) => ({
      id: m.organization.id,
      name: m.organization.name,
      slug: m.organization.slug,
      role: m.role.name as OrganizationSummary['role'],
      permissions: m.role.permissions.map((rp) => rp.permission.code as PermissionCode),
    }));
  }

  private toAuthUser(user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    emailVerified: boolean;
    mfaEnabled: boolean;
    isPlatformAdmin: boolean;
    avatarUrl: string | null;
  }): AuthUser {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      emailVerified: user.emailVerified,
      mfaEnabled: user.mfaEnabled,
      isPlatformAdmin: user.isPlatformAdmin,
      avatarUrl: user.avatarUrl,
    };
  }
}
