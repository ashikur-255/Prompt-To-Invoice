import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.module';

@Injectable()
export class OrganizationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listForUser(userId: string) {
    const memberships = await this.prisma.organizationMember.findMany({
      where: { userId },
      include: {
        organization: true,
        role: true,
      },
      orderBy: { joinedAt: 'asc' },
    });

    return memberships.map((m) => ({
      id: m.organization.id,
      name: m.organization.name,
      slug: m.organization.slug,
      role: m.role.name,
      joinedAt: m.joinedAt,
    }));
  }

  async create(userId: string, input: { name: string; slug?: string }) {
    const baseSlug =
      input.slug ||
      input.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 50);

    const slug = input.slug ? input.slug : `${baseSlug || 'org'}-${randomBytes(3).toString('hex')}`;
    const existing = await this.prisma.organization.findUnique({ where: { slug } });
    if (existing) {
      throw new ConflictException('Organization slug is already taken');
    }

    const ownerRole = await this.prisma.role.findFirst({
      where: { organizationId: null, name: 'OWNER' },
    });
    const starterPlan = await this.prisma.plan.findUnique({ where: { code: 'STARTER' } });

    const org = await this.prisma.$transaction(async (tx) => {
      const createdOrg = await tx.organization.create({
        data: { name: input.name.trim(), slug },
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
          organizationId: createdOrg.id,
          userId,
          roleId,
        },
      });

      if (starterPlan) {
        await tx.subscription.create({
          data: {
            organizationId: createdOrg.id,
            planId: starterPlan.id,
            status: 'ACTIVE',
            currentPeriodStart: new Date(),
            currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          },
        });
      }

      return createdOrg;
    });

    await this.audit.log({
      organizationId: org.id,
      userId,
      action: 'ORG_CREATED',
      resourceType: 'Organization',
      resourceId: org.id,
    });

    return org;
  }

  async getById(organizationId: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
    });
    if (!org) throw new NotFoundException('Organization not found');
    return org;
  }

  async update(organizationId: string, userId: string, input: { name?: string }) {
    const updated = await this.prisma.organization.update({
      where: { id: organizationId },
      data: {
        ...(input.name ? { name: input.name.trim() } : {}),
      },
    });

    await this.audit.log({
      organizationId,
      userId,
      action: 'ORG_UPDATED',
      resourceType: 'Organization',
      resourceId: organizationId,
      metadata: { name: updated.name },
    });

    return updated;
  }
}
