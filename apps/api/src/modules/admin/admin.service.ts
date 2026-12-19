import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.module';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async getOverview(days = 30) {
    const since = new Date(Date.now() - days * 86400_000);

    const [
      totalUsers,
      totalOrganizations,
      activeSubscriptions,
      trialSubscriptions,
      canceledSubscriptions,
      pendingApprovals,
      aiCostAgg,
      invoiceCount,
      paymentCount,
      invoicePaymentsUsd,
      invoicePaymentsEur,
      allSubsByPlan,
      recentOrgs,
      recentActivity,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.organization.count(),
      this.prisma.subscription.findMany({
        where: { status: 'ACTIVE' },
        include: { plan: true },
      }),
      this.prisma.subscription.count({ where: { status: 'TRIALING' } }),
      this.prisma.subscription.count({ where: { status: 'CANCELED' } }),
      this.prisma.subscription.count({ where: { status: { in: ['INCOMPLETE', 'PAST_DUE'] } } }),
      this.prisma.aIUsageRecord.aggregate({
        where: { createdAt: { gte: since } },
        _sum: { estimatedCostUsd: true, totalTokens: true },
      }),
      this.prisma.invoice.count(),
      this.prisma.payment.count(),
      this.prisma.payment.aggregate({
        where: { currency: 'USD', paidAt: { gte: since } },
        _sum: { amount: true },
      }),
      this.prisma.payment.aggregate({
        where: { currency: 'EUR', paidAt: { gte: since } },
        _sum: { amount: true },
      }),
      this.prisma.subscription.findMany({
        include: { plan: { select: { code: true, name: true } } },
      }),
      this.prisma.organization.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: { select: { members: true, invoices: true } },
          subscriptions: { include: { plan: true }, take: 1, orderBy: { createdAt: 'desc' } },
        },
      }),
      this.prisma.auditLog.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { email: true, firstName: true, lastName: true } } },
      }),
    ]);

    let mrrCents = 0;
    let paidOrganizations = 0;
    let freeOrganizations = 0;
    for (const sub of activeSubscriptions) {
      if (sub.plan.monthlyPriceCents && sub.plan.monthlyPriceCents > 0) {
        mrrCents += sub.plan.monthlyPriceCents;
        paidOrganizations += 1;
      } else {
        freeOrganizations += 1;
      }
    }

    const planCounts: Record<string, number> = {
      STARTER: 0,
      PROFESSIONAL: 0,
      BUSINESS: 0,
      ENTERPRISE: 0,
    };
    for (const s of allSubsByPlan) {
      planCounts[s.plan.code] = (planCounts[s.plan.code] ?? 0) + 1;
    }

    return {
      mrrUsd: (mrrCents / 100).toFixed(2),
      arrUsd: ((mrrCents * 12) / 100).toFixed(2),
      totalUsers,
      totalOrganizations,
      activeSubscriptions: activeSubscriptions.length,
      trialOrganizations: trialSubscriptions,
      churnedSubscriptions: canceledSubscriptions,
      pendingApprovals,
      freeOrganizations,
      paidOrganizations,
      customerPaymentVolumeUsd: invoicePaymentsUsd._sum.amount?.toString() ?? '0.00',
      customerPaymentVolumeEur: invoicePaymentsEur._sum.amount?.toString() ?? '0.00',
      aiTotalTokens: aiCostAgg._sum.totalTokens ?? 0,
      aiTotalCostUsd: aiCostAgg._sum.estimatedCostUsd?.toString() ?? '0.000000',
      invoiceVolume: invoiceCount,
      paymentVolume: paymentCount,
      planDistribution: Object.entries(planCounts).map(([code, count]) => ({ code, count })),
      recentOrganizations: recentOrgs,
      recentActivity,
    };
  }

  async listOrganizations(query: { search?: string; planCode?: string; status?: string; page?: number; limit?: number }) {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const where: Prisma.OrganizationWhereInput = {
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { slug: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(query.status === 'SUSPENDED'
        ? { suspendedAt: { not: null } }
        : query.status === 'ACTIVE'
          ? { suspendedAt: null }
          : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.organization.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: { select: { members: true, invoices: true, businessProfiles: true } },
          members: {
            where: { role: { name: 'OWNER' } },
            include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } },
            take: 1,
          },
          subscriptions: { include: { plan: true }, take: 1, orderBy: { createdAt: 'desc' } },
        },
      }),
      this.prisma.organization.count({ where }),
    ]);

    const filtered = query.planCode
      ? items.filter((o) => o.subscriptions[0]?.plan?.code === query.planCode)
      : items;

    return {
      items: filtered,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getOrganizationDetail(id: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id },
      include: {
        members: {
          include: {
            user: { select: { id: true, email: true, firstName: true, lastName: true, lastLoginAt: true } },
            role: { select: { name: true } },
          },
        },
        subscriptions: {
          include: { plan: true, billingEvents: { orderBy: { createdAt: 'desc' }, take: 10 } },
          orderBy: { createdAt: 'desc' },
        },
        _count: { select: { invoices: true, clients: true, businessProfiles: true } },
      },
    });
    if (!org) throw new NotFoundException('Organization not found');

    const [aiAgg, auditLogs] = await Promise.all([
      this.prisma.aIUsageRecord.aggregate({
        where: { organizationId: id },
        _sum: { totalTokens: true, estimatedCostUsd: true },
        _count: { id: true },
      }),
      this.prisma.auditLog.findMany({
        where: { organizationId: id },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
    ]);

    return {
      ...org,
      aiUsage: {
        generations: aiAgg._count.id,
        totalTokens: aiAgg._sum.totalTokens ?? 0,
        estimatedCostUsd: aiAgg._sum.estimatedCostUsd?.toString() ?? '0.000000',
      },
      auditLogs,
    };
  }

  async suspendOrganization(adminId: string, id: string, reason: string) {
    if (!reason?.trim()) throw new BadRequestException('Suspension reason is required');
    const org = await this.prisma.organization.findUnique({ where: { id } });
    if (!org) throw new NotFoundException('Organization not found');

    const updated = await this.prisma.organization.update({
      where: { id },
      data: { suspendedAt: new Date(), suspensionReason: reason.trim() },
    });
    await this.audit.log({
      organizationId: id,
      userId: adminId,
      action: 'ADMIN_ORGANIZATION_SUSPENDED',
      resourceType: 'Organization',
      resourceId: id,
      metadata: { reason: reason.trim() },
    });
    return updated;
  }

  async reactivateOrganization(adminId: string, id: string) {
    const org = await this.prisma.organization.findUnique({ where: { id } });
    if (!org) throw new NotFoundException('Organization not found');

    const updated = await this.prisma.organization.update({
      where: { id },
      data: { suspendedAt: null, suspensionReason: null },
    });
    await this.audit.log({
      organizationId: id,
      userId: adminId,
      action: 'ADMIN_ORGANIZATION_REACTIVATED',
      resourceType: 'Organization',
      resourceId: id,
    });
    return updated;
  }

  async listUsers(query: { search?: string; status?: string; page?: number; limit?: number }) {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const where: Prisma.UserWhereInput = {
      ...(query.search
        ? {
            OR: [
              { email: { contains: query.search, mode: 'insensitive' } },
              { firstName: { contains: query.search, mode: 'insensitive' } },
              { lastName: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(query.status === 'SUSPENDED'
        ? { suspendedAt: { not: null } }
        : query.status === 'ACTIVE'
          ? { suspendedAt: null }
          : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          emailVerified: true,
          mfaEnabled: true,
          isPlatformAdmin: true,
          suspendedAt: true,
          suspensionReason: true,
          lastLoginAt: true,
          createdAt: true,
          memberships: {
            include: {
              organization: { select: { id: true, name: true } },
              role: { select: { name: true } },
            },
          },
          _count: { select: { sessions: { where: { revokedAt: null, expiresAt: { gt: new Date() } } } } },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return { items, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async suspendUser(adminId: string, userId: string, reason: string) {
    if (adminId === userId) throw new BadRequestException('Cannot suspend your own account');
    if (!reason?.trim()) throw new BadRequestException('Suspension reason is required');

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { suspendedAt: new Date(), suspensionReason: reason.trim() },
      select: { id: true, email: true, suspendedAt: true, suspensionReason: true },
    });
    await this.prisma.userSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await this.audit.log({
      userId: adminId,
      action: 'ADMIN_USER_SUSPENDED',
      resourceType: 'User',
      resourceId: userId,
      metadata: { reason: reason.trim() },
    });
    return updated;
  }

  async reactivateUser(adminId: string, userId: string) {
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { suspendedAt: null, suspensionReason: null },
      select: { id: true, email: true, suspendedAt: true },
    });
    await this.audit.log({
      userId: adminId,
      action: 'ADMIN_USER_REACTIVATED',
      resourceType: 'User',
      resourceId: userId,
    });
    return updated;
  }

  async revokeUserSessions(adminId: string, userId: string) {
    const res = await this.prisma.userSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await this.audit.log({
      userId: adminId,
      action: 'ADMIN_USER_SESSIONS_REVOKED',
      resourceType: 'User',
      resourceId: userId,
      metadata: { revokedCount: res.count },
    });
    return { revokedCount: res.count };
  }

  async listPlans() {
    return this.prisma.plan.findMany({
      include: {
        features: true,
        _count: { select: { subscriptions: true } },
      },
      orderBy: { monthlyPriceCents: 'asc' },
    });
  }

  async updatePlan(
    adminId: string,
    id: string,
    input: {
      name?: string;
      description?: string;
      monthlyPriceCents?: number | null;
      isActive?: boolean;
      features?: Array<{ featureKey: string; limitValue?: number | null; booleanValue?: boolean | null }>;
    },
  ) {
    const plan = await this.prisma.plan.findUnique({ where: { id } });
    if (!plan) throw new NotFoundException('Plan not found');

    await this.prisma.plan.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.monthlyPriceCents !== undefined ? { monthlyPriceCents: input.monthlyPriceCents } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });

    if (input.features && input.features.length > 0) {
      for (const f of input.features) {
        await this.prisma.planFeature.upsert({
          where: { planId_featureKey: { planId: id, featureKey: f.featureKey } },
          update: {
            ...(f.limitValue !== undefined ? { limitValue: f.limitValue } : {}),
            ...(f.booleanValue !== undefined ? { booleanValue: f.booleanValue } : {}),
          },
          create: {
            planId: id,
            featureKey: f.featureKey,
            limitValue: f.limitValue ?? null,
            booleanValue: f.booleanValue ?? null,
          },
        });
      }
    }

    const updated = await this.prisma.plan.findUnique({
      where: { id },
      include: { features: true },
    });

    await this.audit.log({
      userId: adminId,
      action: 'ADMIN_PLAN_UPDATED',
      resourceType: 'Plan',
      resourceId: id,
      metadata: input as Record<string, unknown>,
    });

    return updated;
  }

  async listPlatformPayments() {
    return this.prisma.billingEvent.findMany({
      include: {
        subscription: {
          include: {
            organization: { select: { id: true, name: true } },
            plan: { select: { code: true, name: true, monthlyPriceCents: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async getAiUsageReport() {
    const [totals, byOrg, recentGenerations, failedCount] = await Promise.all([
      this.prisma.aIUsageRecord.aggregate({
        _sum: { promptTokens: true, completionTokens: true, totalTokens: true, estimatedCostUsd: true },
        _count: { id: true },
      }),
      this.prisma.aIUsageRecord.groupBy({
        by: ['organizationId'],
        _sum: { totalTokens: true, estimatedCostUsd: true },
        _count: { id: true },
      }),
      this.prisma.aIGeneration.findMany({
        take: 25,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          organizationId: true,
          model: true,
          promptVersion: true,
          validationPassed: true,
          errorMessage: true,
          createdAt: true,
          organization: { select: { name: true } },
        },
      }),
      this.prisma.aIGeneration.count({ where: { validationPassed: false } }),
    ]);

    const orgIds = byOrg.map((b) => b.organizationId);
    const orgs = await this.prisma.organization.findMany({
      where: { id: { in: orgIds } },
      select: { id: true, name: true },
    });
    const orgMap = new Map(orgs.map((o) => [o.id, o.name]));

    return {
      summary: {
        totalGenerations: totals._count.id,
        failedGenerations: failedCount,
        promptTokens: totals._sum.promptTokens ?? 0,
        completionTokens: totals._sum.completionTokens ?? 0,
        totalTokens: totals._sum.totalTokens ?? 0,
        estimatedCostUsd: totals._sum.estimatedCostUsd?.toString() ?? '0.000000',
      },
      byOrganization: byOrg.map((b) => ({
        organizationId: b.organizationId,
        organizationName: orgMap.get(b.organizationId) ?? 'Unknown',
        generations: b._count.id,
        totalTokens: b._sum.totalTokens ?? 0,
        estimatedCostUsd: b._sum.estimatedCostUsd?.toString() ?? '0.000000',
      })),
      recentGenerations,
    };
  }

  async getSecurityOverview() {
    const [admins, activeSessions, securityEvents] = await Promise.all([
      this.prisma.user.findMany({
        where: { isPlatformAdmin: true },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          mfaEnabled: true,
          lastLoginAt: true,
          createdAt: true,
        },
      }),
      this.prisma.userSession.findMany({
        where: { revokedAt: null, expiresAt: { gt: new Date() }, user: { isPlatformAdmin: true } },
        include: { user: { select: { email: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.auditLog.findMany({
        where: {
          action: {
            in: [
              'AUTH_LOGIN',
              'AUTH_LOGOUT',
              'ADMIN_USER_SUSPENDED',
              'ADMIN_USER_SESSIONS_REVOKED',
              'ADMIN_SUBSCRIPTION_APPROVED',
              'ADMIN_SUBSCRIPTION_REVOKED',
            ],
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
    ]);

    return { admins, activeSessions, securityEvents };
  }

  async getIntegrationsAndHealth() {
    let dbHealthy = false;
    try {
      await Promise.race([
        this.prisma.$queryRaw`SELECT 1`,
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 1500)),
      ]);
      dbHealthy = true;
    } catch {
      dbHealthy = false;
    }

    const redisConfigured = Boolean(process.env.REDIS_URL);

    return {
      api: {
        status: 'UP',
        uptimeSeconds: Math.floor(process.uptime()),
        nodeVersion: process.version,
      },
      integrations: [
        {
          key: 'postgres',
          name: 'PostgreSQL Database',
          configured: Boolean(process.env.DATABASE_URL),
          status: dbHealthy ? 'VERIFIED' : 'UNAVAILABLE',
        },
        {
          key: 'redis',
          name: 'Redis (BullMQ & Queues)',
          configured: redisConfigured,
          status: redisConfigured ? 'CONFIGURED' : 'NOT_CONFIGURED',
        },
        {
          key: 'openai',
          name: 'OpenAI API',
          configured: Boolean(process.env.OPENAI_API_KEY),
          status: process.env.OPENAI_API_KEY ? 'CONFIGURED_UNVERIFIED' : 'NOT_CONFIGURED',
        },
        {
          key: 'stripe_billing',
          name: 'Stripe Billing',
          configured: Boolean(process.env.STRIPE_SECRET_KEY),
          status: process.env.STRIPE_SECRET_KEY ? 'CONFIGURED_UNVERIFIED' : 'NOT_CONFIGURED',
        },
        {
          key: 'stripe_connect',
          name: 'Stripe Connect / Payments',
          configured: Boolean(process.env.STRIPE_CONNECT_WEBHOOK_SECRET || process.env.STRIPE_SECRET_KEY),
          status: process.env.STRIPE_SECRET_KEY ? 'CONFIGURED_UNVERIFIED' : 'NOT_CONFIGURED',
        },
        {
          key: 'resend',
          name: 'Resend Transactional Email',
          configured: Boolean(process.env.RESEND_API_KEY),
          status: process.env.RESEND_API_KEY ? 'CONFIGURED_UNVERIFIED' : 'NOT_CONFIGURED',
        },
        {
          key: 's3',
          name: 'S3-Compatible Storage',
          configured: Boolean(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID),
          status: process.env.S3_BUCKET ? 'CONFIGURED_UNVERIFIED' : 'NOT_CONFIGURED',
        },
        {
          key: 'google_oauth',
          name: 'Google OAuth',
          configured: Boolean(process.env.GOOGLE_CLIENT_ID),
          status: process.env.GOOGLE_CLIENT_ID ? 'CONFIGURED_UNVERIFIED' : 'NOT_CONFIGURED',
        },
      ],
    };
  }
}
