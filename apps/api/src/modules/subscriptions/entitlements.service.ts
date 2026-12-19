import { ForbiddenException, Injectable } from '@nestjs/common';
import { PLAN_TIERS } from '@prompttoinvoice/config';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class EntitlementsService {
  constructor(private readonly prisma: PrismaService) {}

  async getOrganizationPlan(organizationId: string) {
    const subscription = await this.prisma.subscription.findFirst({
      where: { organizationId, status: { in: ['ACTIVE', 'TRIALING', 'PAST_DUE'] } },
      include: { plan: { include: { features: true } } },
      orderBy: { createdAt: 'desc' },
    });

    const latestSubscription =
      subscription ??
      (await this.prisma.subscription.findFirst({
        where: { organizationId },
        include: { plan: { include: { features: true } } },
        orderBy: { createdAt: 'desc' },
      }));

    const startOfMonth = new Date();
    startOfMonth.setUTCDate(1);
    startOfMonth.setUTCHours(0, 0, 0, 0);

    const [invoicesThisMonth, businessProfiles, aiGenerationsThisMonth, teamMembers] =
      await Promise.all([
        this.prisma.invoice.count({
          where: { organizationId, createdAt: { gte: startOfMonth } },
        }),
        this.prisma.businessProfile.count({ where: { organizationId } }),
        this.prisma.aIGeneration.count({
          where: { organizationId, createdAt: { gte: startOfMonth } },
        }),
        this.prisma.organizationMember.count({ where: { organizationId } }),
      ]);

    const usage = {
      invoicesThisMonth,
      businessProfiles,
      aiGenerationsThisMonth,
      teamMembers,
    };

    if (!subscription) {
      return {
        planCode: 'STARTER',
        planName: 'Starter',
        subscriptionId: latestSubscription?.id ?? null,
        status: latestSubscription?.status ?? 'ACTIVE',
        pendingPlanName:
          latestSubscription?.status === 'INCOMPLETE' ? latestSubscription.plan.name : null,
        features: {
          max_invoices_per_month: PLAN_TIERS.STARTER.maxInvoicesPerMonth,
          max_business_profiles: PLAN_TIERS.STARTER.maxBusinessProfiles,
          max_ai_generations_per_month: PLAN_TIERS.STARTER.maxAiGenerationsPerMonth,
          max_team_members: PLAN_TIERS.STARTER.maxTeamMembers,
          advanced_templates: PLAN_TIERS.STARTER.advancedTemplates,
          advanced_analytics: PLAN_TIERS.STARTER.advancedAnalytics,
          api_access: PLAN_TIERS.STARTER.apiAccess,
        },
        usage,
      };
    }

    const featureMap: Record<string, number | boolean | null> = {};
    for (const f of subscription.plan.features) {
      featureMap[f.featureKey] = f.limitValue !== null ? f.limitValue : f.booleanValue;
    }

    return {
      planCode: subscription.plan.code,
      planName: subscription.plan.name,
      subscriptionId: subscription.id,
      status: subscription.status,
      pendingPlanName: null,
      features: featureMap,
      usage,
    };
  }

  async assertBusinessProfileLimit(organizationId: string): Promise<void> {
    const plan = await this.getOrganizationPlan(organizationId);
    const limit = plan.features.max_business_profiles;
    if (typeof limit === 'number' && plan.usage.businessProfiles >= limit) {
      throw new ForbiddenException(
        `Your ${plan.planName} plan allows up to ${limit} business profile(s). Please upgrade to add more.`,
      );
    }
  }

  async assertMonthlyInvoiceLimit(organizationId: string): Promise<void> {
    const plan = await this.getOrganizationPlan(organizationId);
    const limit = plan.features.max_invoices_per_month;
    if (typeof limit === 'number' && plan.usage.invoicesThisMonth >= limit) {
      throw new ForbiddenException(
        `Monthly invoice limit (${limit}) reached for the ${plan.planName} plan. Please upgrade to continue.`,
      );
    }
  }

  async assertMonthlyAiLimit(organizationId: string): Promise<void> {
    const plan = await this.getOrganizationPlan(organizationId);
    const limit = plan.features.max_ai_generations_per_month;
    if (typeof limit === 'number' && plan.usage.aiGenerationsThisMonth >= limit) {
      throw new ForbiddenException(
        `Monthly AI generation limit (${limit}) reached for the ${plan.planName} plan.`,
      );
    }
  }

  async assertTeamMemberLimit(organizationId: string): Promise<void> {
    const plan = await this.getOrganizationPlan(organizationId);
    const limit = plan.features.max_team_members;
    if (typeof limit === 'number' && plan.usage.teamMembers >= limit) {
      throw new ForbiddenException(
        `Team member limit (${limit}) reached for the ${plan.planName} plan. Please upgrade to invite more members.`,
      );
    }
  }
}
