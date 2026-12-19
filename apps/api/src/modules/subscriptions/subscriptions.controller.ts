import { BadRequestException, Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { PERMISSIONS } from '@prompttoinvoice/config';
import { PrismaService } from '../../database/prisma.service';
import { AuthGuard } from '../../guards/auth.guard';
import { TenantGuard } from '../../guards/tenant.guard';
import { PermissionsGuard } from '../../guards/permissions.guard';
import {
  CurrentTenant,
  CurrentUser,
  RequirePermissions,
  TenantContext,
} from '../../common/decorators/auth.decorator';
import type { AuthUser } from '@prompttoinvoice/shared-types';
import { EntitlementsService } from './entitlements.service';
import { AuditService } from '../audit/audit.module';

@ApiTags('Subscriptions & Plans')
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly entitlements: EntitlementsService,
    private readonly audit: AuditService,
  ) {}

  @Get('plans')
  @ApiOperation({ summary: 'List available SaaS subscription plans and features' })
  async listPlans() {
    return this.prisma.plan.findMany({
      where: { isActive: true },
      include: { features: true },
      orderBy: { monthlyPriceCents: 'asc' },
    });
  }

  @Get('current')
  @UseGuards(AuthGuard, TenantGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.BILLING_READ)
  @ApiBearerAuth()
  @ApiHeader({ name: 'x-organization-id', required: true })
  @ApiOperation({ summary: 'Get active subscription, entitlements, and live usage counters' })
  async getCurrent(@CurrentTenant() tenant: TenantContext) {
    return this.entitlements.getOrganizationPlan(tenant.organizationId);
  }

  @Get('history')
  @UseGuards(AuthGuard, TenantGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.BILLING_READ)
  @ApiBearerAuth()
  @ApiHeader({ name: 'x-organization-id', required: true })
  @ApiOperation({ summary: 'Get subscription billing & payment history for organization' })
  async getHistory(@CurrentTenant() tenant: TenantContext) {
    return this.prisma.billingEvent.findMany({
      where: { subscription: { organizationId: tenant.organizationId } },
      include: {
        subscription: { include: { plan: { select: { code: true, name: true, monthlyPriceCents: true } } } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  @Post('request-plan')
  @UseGuards(AuthGuard, TenantGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.BILLING_MANAGE)
  @ApiBearerAuth()
  @ApiHeader({ name: 'x-organization-id', required: true })
  @ApiOperation({ summary: 'Submit plan payment / upgrade request for Super Admin approval' })
  async requestPlan(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      planCode: string;
      paymentReference?: string;
      paymentMethod?: string;
      cardLast4?: string;
      cardBrand?: string;
      cardholderName?: string;
      billingEmail?: string;
      notes?: string;
    },
  ) {
    const plan = await this.prisma.plan.findUnique({ where: { code: body.planCode } });
    if (!plan) throw new BadRequestException(`Unknown plan code: ${body.planCode}`);

    const isFree = !plan.monthlyPriceCents || plan.monthlyPriceCents === 0;
    const stripeKey = process.env.STRIPE_SECRET_KEY;

    // If live Stripe secret & price ID are configured, create a real Stripe Checkout Session
    if (!isFree && stripeKey && plan.stripePriceId && body.paymentMethod !== 'BANK_TRANSFER') {
      const appUrl = process.env.APP_URL || 'http://localhost:5174';
      const params = new URLSearchParams({
        mode: 'subscription',
        'line_items[0][price]': plan.stripePriceId,
        'line_items[0][quantity]': '1',
        success_url: `${appUrl}/billing?checkout=success`,
        cancel_url: `${appUrl}/billing?checkout=canceled`,
        'metadata[organizationId]': tenant.organizationId,
        'metadata[planCode]': plan.code,
      });
      const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${stripeKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });
      if (stripeRes.ok) {
        const session = (await stripeRes.json()) as { id: string; url: string };
        return { checkoutUrl: session.url, sessionId: session.id, pendingApproval: true };
      }
    }

    const periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const generatedRef =
      body.paymentReference ||
      (body.cardLast4
        ? `pi_sandbox_${Date.now().toString(36)}_${body.cardLast4}`
        : `tx_${Date.now().toString(36)}`);

    const existing = await this.prisma.subscription.findFirst({
      where: { organizationId: tenant.organizationId },
      orderBy: { createdAt: 'desc' },
    });

    const targetStatus = isFree ? 'ACTIVE' : 'INCOMPLETE';

    const sub = existing
      ? await this.prisma.subscription.update({
          where: { id: existing.id },
          data: {
            planId: plan.id,
            status: targetStatus,
            cancelAtPeriodEnd: false,
            currentPeriodStart: new Date(),
            currentPeriodEnd: periodEnd,
          },
        })
      : await this.prisma.subscription.create({
          data: {
            organizationId: tenant.organizationId,
            planId: plan.id,
            status: targetStatus,
            currentPeriodStart: new Date(),
            currentPeriodEnd: periodEnd,
          },
        });

    await this.prisma.billingEvent.create({
      data: {
        subscriptionId: sub.id,
        eventType: isFree ? 'PLAN_ACTIVATED_FREE' : 'PLAN_PAYMENT_SUBMITTED',
        payload: {
          planCode: plan.code,
          planName: plan.name,
          amountCents: plan.monthlyPriceCents ?? 0,
          paymentReference: generatedRef,
          paymentMethod: body.paymentMethod || 'CARD',
          cardLast4: body.cardLast4 || null,
          cardBrand: body.cardBrand || null,
          cardholderName: body.cardholderName || null,
          billingEmail: body.billingEmail || user.email,
          notes: body.notes || null,
          submittedByEmail: user.email,
        } as Prisma.InputJsonValue,
      },
    });

    await this.audit.log({
      organizationId: tenant.organizationId,
      userId: user.id,
      action: isFree ? 'SUBSCRIPTION_PLAN_ACTIVATED' : 'SUBSCRIPTION_PAYMENT_SUBMITTED',
      resourceType: 'Subscription',
      resourceId: sub.id,
      metadata: { planCode: plan.code, status: targetStatus },
    });

    return {
      ...(await this.entitlements.getOrganizationPlan(tenant.organizationId)),
      pendingApproval: !isFree,
    };
  }

  @Post('change-plan')
  @UseGuards(AuthGuard, TenantGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.BILLING_MANAGE)
  @ApiBearerAuth()
  @ApiHeader({ name: 'x-organization-id', required: true })
  @ApiOperation({ summary: 'Change or upgrade organization subscription plan' })
  async changePlan(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() user: AuthUser,
    @Body('planCode') planCode: string,
  ) {
    const plan = await this.prisma.plan.findUnique({ where: { code: planCode } });
    if (!plan) throw new BadRequestException(`Unknown plan code: ${planCode}`);

    const existing = await this.prisma.subscription.findFirst({
      where: { organizationId: tenant.organizationId },
      orderBy: { createdAt: 'desc' },
    });

    const periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const sub = existing
      ? await this.prisma.subscription.update({
          where: { id: existing.id },
          data: {
            planId: plan.id,
            status: 'ACTIVE',
            cancelAtPeriodEnd: false,
            currentPeriodStart: new Date(),
            currentPeriodEnd: periodEnd,
          },
        })
      : await this.prisma.subscription.create({
          data: {
            organizationId: tenant.organizationId,
            planId: plan.id,
            status: 'ACTIVE',
            currentPeriodStart: new Date(),
            currentPeriodEnd: periodEnd,
          },
        });

    await this.audit.log({
      organizationId: tenant.organizationId,
      userId: user.id,
      action: 'SUBSCRIPTION_PLAN_CHANGED',
      resourceType: 'Subscription',
      resourceId: sub.id,
      metadata: { planCode },
    });

    return this.entitlements.getOrganizationPlan(tenant.organizationId);
  }
}
