import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import type { SystemRole } from '@prompttoinvoice/config';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.module';
import { EntitlementsService } from '../subscriptions/entitlements.service';

@Injectable()
export class TeamService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly entitlements: EntitlementsService,
  ) {}

  async listMembers(organizationId: string) {
    const members = await this.prisma.organizationMember.findMany({
      where: { organizationId },
      include: {
        user: {
          select: { id: true, email: true, firstName: true, lastName: true, avatarUrl: true },
        },
        role: true,
      },
      orderBy: { joinedAt: 'asc' },
    });

    return members.map((m) => ({
      id: m.id,
      userId: m.userId,
      email: m.user.email,
      firstName: m.user.firstName,
      lastName: m.user.lastName,
      role: m.role.name,
      joinedAt: m.joinedAt,
    }));
  }

  async inviteMember(
    organizationId: string,
    invitedById: string,
    input: { email: string; role: SystemRole },
  ) {
    await this.entitlements.assertTeamMemberLimit(organizationId);
    const email = input.email.toLowerCase().trim();
    const existingMember = await this.prisma.organizationMember.findFirst({
      where: { organizationId, user: { email } },
    });
    if (existingMember) {
      throw new ConflictException('User is already a member of this organization');
    }

    const role = await this.prisma.role.findFirst({
      where: { organizationId: null, name: input.role },
    });
    if (!role) {
      throw new BadRequestException(`Unknown role: ${input.role}`);
    }

    const token = randomBytes(24).toString('hex');
    const invitation = await this.prisma.organizationInvitation.create({
      data: {
        organizationId,
        email,
        roleId: role.id,
        invitedById,
        token,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    await this.audit.log({
      organizationId,
      userId: invitedById,
      action: 'TEAM_MEMBER_INVITED',
      resourceType: 'OrganizationInvitation',
      resourceId: invitation.id,
      metadata: { email, role: input.role },
    });

    return {
      id: invitation.id,
      email: invitation.email,
      role: input.role,
      expiresAt: invitation.expiresAt,
      tokenDevOnly: process.env.NODE_ENV !== 'production' ? token : undefined,
    };
  }

  async acceptInvitation(userId: string, userEmail: string, token: string) {
    const invitation = await this.prisma.organizationInvitation.findUnique({
      where: { token },
      include: { organization: true, role: true },
    });
    if (!invitation || invitation.acceptedAt || invitation.expiresAt < new Date()) {
      throw new BadRequestException('Invalid or expired invitation token');
    }
    if (invitation.email.toLowerCase() !== userEmail.toLowerCase()) {
      throw new BadRequestException('Invitation email does not match your account');
    }

    const member = await this.prisma.$transaction(async (tx) => {
      const created = await tx.organizationMember.upsert({
        where: {
          organizationId_userId: {
            organizationId: invitation.organizationId,
            userId,
          },
        },
        update: { roleId: invitation.roleId },
        create: {
          organizationId: invitation.organizationId,
          userId,
          roleId: invitation.roleId,
        },
      });

      await tx.organizationInvitation.update({
        where: { id: invitation.id },
        data: { acceptedAt: new Date() },
      });

      return created;
    });

    await this.audit.log({
      organizationId: invitation.organizationId,
      userId,
      action: 'TEAM_INVITATION_ACCEPTED',
      resourceType: 'OrganizationMember',
      resourceId: member.id,
    });

    return {
      organizationId: invitation.organizationId,
      organizationName: invitation.organization.name,
      role: invitation.role.name,
    };
  }

  async updateMemberRole(
    organizationId: string,
    actorId: string,
    memberId: string,
    roleName: SystemRole,
  ) {
    const member = await this.prisma.organizationMember.findFirst({
      where: { id: memberId, organizationId },
      include: { role: true },
    });
    if (!member) {
      throw new NotFoundException('Team member not found');
    }

    const newRole = await this.prisma.role.findFirst({
      where: { organizationId: null, name: roleName },
    });
    if (!newRole) {
      throw new BadRequestException(`Unknown role: ${roleName}`);
    }

    if (member.role.name === 'OWNER' && roleName !== 'OWNER') {
      const ownerCount = await this.prisma.organizationMember.count({
        where: { organizationId, role: { name: 'OWNER' } },
      });
      if (ownerCount <= 1) {
        throw new BadRequestException('Cannot demote the last organization owner');
      }
    }

    const updated = await this.prisma.organizationMember.update({
      where: { id: memberId },
      data: { roleId: newRole.id },
      include: { role: true },
    });

    await this.audit.log({
      organizationId,
      userId: actorId,
      action: 'TEAM_ROLE_UPDATED',
      resourceType: 'OrganizationMember',
      resourceId: memberId,
      metadata: { newRole: roleName },
    });

    return { id: updated.id, role: updated.role.name };
  }

  async removeMember(organizationId: string, actorId: string, memberId: string) {
    const member = await this.prisma.organizationMember.findFirst({
      where: { id: memberId, organizationId },
      include: { role: true },
    });
    if (!member) {
      throw new NotFoundException('Team member not found');
    }

    if (member.role.name === 'OWNER') {
      const ownerCount = await this.prisma.organizationMember.count({
        where: { organizationId, role: { name: 'OWNER' } },
      });
      if (ownerCount <= 1) {
        throw new BadRequestException('Cannot remove the last organization owner');
      }
    }

    await this.prisma.organizationMember.delete({ where: { id: memberId } });

    await this.audit.log({
      organizationId,
      userId: actorId,
      action: 'TEAM_MEMBER_REMOVED',
      resourceType: 'OrganizationMember',
      resourceId: memberId,
    });

    return { removed: true };
  }

  async listActivity(organizationId: string, limit = 50) {
    return this.prisma.auditLog.findMany({
      where: { organizationId },
      include: {
        user: { select: { id: true, email: true, firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 100),
    });
  }
}
