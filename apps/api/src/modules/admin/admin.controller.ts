import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { AuthGuard } from '../../guards/auth.guard';
import { PlatformAdminGuard } from '../../guards/permissions.guard';
import { CurrentUser } from '../../common/decorators/auth.decorator';
import type { AuthUser } from '@prompttoinvoice/shared-types';
import { AuditService } from '../audit/audit.module';
import { AdminService } from './admin.service';

@ApiTags('Platform Admin')
@ApiBearerAuth()
@UseGuards(AuthGuard, PlatformAdminGuard)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly adminService: AdminService,
  ) {}

  @Get('overview')
  @ApiOperation({ summary: 'Platform-wide SaaS metrics, MRR, ARR, and activity' })
  async getOverview(@Query('days') days?: string) {
    return this.adminService.getOverview(days ? Number(days) : 30);
  }

  @Get('organizations')
  @ApiOperation({ summary: 'Search, filter, and paginate customer organizations' })
  async listOrganizations(
    @Query('search') search?: string,
    @Query('planCode') planCode?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.listOrganizations({
      search,
      planCode,
      status,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
  }

  @Get('organizations/:id')
  @ApiOperation({ summary: 'Get detailed organization profile, usage, billing, and audit' })
  async getOrganizationDetail(@Param('id') id: string) {
    return this.adminService.getOrganizationDetail(id);
  }

  @Post('organizations/:id/suspend')
  @ApiOperation({ summary: 'Suspend an organization with required reason' })
  async suspendOrganization(
    @CurrentUser() admin: AuthUser,
    @Param('id') id: string,
    @Body('reason') reason: string,
  ) {
    return this.adminService.suspendOrganization(admin.id, id, reason);
  }

  @Post('organizations/:id/reactivate')
  @ApiOperation({ summary: 'Reactivate a suspended organization' })
  async reactivateOrganization(@CurrentUser() admin: AuthUser, @Param('id') id: string) {
    return this.adminService.reactivateOrganization(admin.id, id);
  }

  @Get('users')
  @ApiOperation({ summary: 'List and search global platform users' })
  async listUsers(
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.listUsers({
      search,
      status,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
  }

  @Post('users/:id/suspend')
  @ApiOperation({ summary: 'Suspend a user account and revoke sessions' })
  async suspendUser(
    @CurrentUser() admin: AuthUser,
    @Param('id') id: string,
    @Body('reason') reason: string,
  ) {
    return this.adminService.suspendUser(admin.id, id, reason);
  }

  @Post('users/:id/reactivate')
  @ApiOperation({ summary: 'Reactivate a suspended user account' })
  async reactivateUser(@CurrentUser() admin: AuthUser, @Param('id') id: string) {
    return this.adminService.reactivateUser(admin.id, id);
  }

  @Delete('users/:id/sessions')
  @ApiOperation({ summary: 'Revoke all active sessions for a user' })
  async revokeUserSessions(@CurrentUser() admin: AuthUser, @Param('id') id: string) {
    return this.adminService.revokeUserSessions(admin.id, id);
  }

  @Get('subscriptions')
  @ApiOperation({ summary: 'List all SaaS subscriptions and billing payment events' })
  async listSubscriptions() {
    return this.prisma.subscription.findMany({
      include: {
        organization: { select: { id: true, name: true, slug: true } },
        plan: { select: { id: true, code: true, name: true, monthlyPriceCents: true } },
        billingEvents: { orderBy: { createdAt: 'desc' }, take: 5 },
      },
      orderBy: { updatedAt: 'desc' },
      take: 100,
    });
  }

  @Post('subscriptions/:id/approve')
  @ApiOperation({ summary: 'Super Admin: Confirm payment received and activate organization plan permissions' })
  async approveSubscription(@CurrentUser() admin: AuthUser, @Param('id') id: string) {
    const sub = await this.prisma.subscription.findUnique({
      where: { id },
      include: { plan: true, organization: true },
    });
    if (!sub) throw new NotFoundException('Subscription not found');

    const updated = await this.prisma.subscription.update({
      where: { id },
      data: {
        status: 'ACTIVE',
        cancelAtPeriodEnd: false,
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
      include: { plan: true, organization: true },
    });

    await this.prisma.billingEvent.create({
      data: {
        subscriptionId: id,
        eventType: 'PAYMENT_RECEIVED_APPROVED',
        payload: {
          planCode: sub.plan.code,
          planName: sub.plan.name,
          amountCents: sub.plan.monthlyPriceCents ?? 0,
          approvedBy: admin.email,
        } as Prisma.InputJsonValue,
      },
    });

    await this.audit.log({
      organizationId: sub.organizationId,
      userId: admin.id,
      action: 'ADMIN_SUBSCRIPTION_APPROVED',
      resourceType: 'Subscription',
      resourceId: id,
      metadata: { planCode: sub.plan.code },
    });

    return updated;
  }

  @Post('subscriptions/:id/revoke')
  @ApiOperation({ summary: 'Super Admin: Suspend or revoke organization plan access' })
  async revokeSubscription(
    @CurrentUser() admin: AuthUser,
    @Param('id') id: string,
    @Body('reason') reason?: string,
  ) {
    const sub = await this.prisma.subscription.findUnique({
      where: { id },
      include: { plan: true },
    });
    if (!sub) throw new NotFoundException('Subscription not found');

    const starterPlan = await this.prisma.plan.findUnique({ where: { code: 'STARTER' } });
    const updated = await this.prisma.subscription.update({
      where: { id },
      data: {
        status: starterPlan ? 'ACTIVE' : 'CANCELED',
        ...(starterPlan ? { planId: starterPlan.id } : {}),
        canceledAt: new Date(),
      },
      include: { plan: true, organization: true },
    });

    await this.prisma.billingEvent.create({
      data: {
        subscriptionId: id,
        eventType: 'SUBSCRIPTION_REVOKED_BY_ADMIN',
        payload: {
          previousPlan: sub.plan.code,
          revokedBy: admin.email,
          reason: reason || 'Revoked by Super Admin',
        } as Prisma.InputJsonValue,
      },
    });

    await this.audit.log({
      organizationId: sub.organizationId,
      userId: admin.id,
      action: 'ADMIN_SUBSCRIPTION_REVOKED',
      resourceType: 'Subscription',
      resourceId: id,
      metadata: { reason: reason || 'Revoked by Super Admin' },
    });

    return updated;
  }

  @Get('plans')
  @ApiOperation({ summary: 'List all SaaS plans, features, and subscriber counts' })
  async listPlans() {
    return this.adminService.listPlans();
  }

  @Patch('plans/:id')
  @ApiOperation({ summary: 'Update SaaS plan metadata, pricing, and feature limits' })
  async updatePlan(
    @CurrentUser() admin: AuthUser,
    @Param('id') id: string,
    @Body()
    body: {
      name?: string;
      description?: string;
      monthlyPriceCents?: number | null;
      isActive?: boolean;
      features?: Array<{ featureKey: string; limitValue?: number | null; booleanValue?: boolean | null }>;
    },
  ) {
    return this.adminService.updatePlan(admin.id, id, body);
  }

  @Get('platform-payments')
  @ApiOperation({ summary: 'SaaS subscription payment transactions' })
  async listPlatformPayments() {
    return this.adminService.listPlatformPayments();
  }

  @Get('payments')
  @ApiOperation({ summary: 'Central ledger of all customer invoice payments across platform' })
  async listCustomerInvoicePayments() {
    return this.prisma.payment.findMany({
      include: {
        organization: { select: { id: true, name: true } },
        client: { select: { id: true, name: true } },
        allocations: {
          include: { invoice: { select: { id: true, invoiceNumber: true } } },
        },
      },
      orderBy: { paidAt: 'desc' },
      take: 100,
    });
  }

  @Get('ai-usage')
  @ApiOperation({ summary: 'AI generation, token consumption, and cost breakdown' })
  async getAiUsage() {
    return this.adminService.getAiUsageReport();
  }

  @Get('security')
  @ApiOperation({ summary: 'Admin accounts, MFA status, active sessions, and security events' })
  async getSecurity() {
    return this.adminService.getSecurityOverview();
  }

  @Get('integrations')
  @ApiOperation({ summary: 'Truthful integration & system health status' })
  async getIntegrations() {
    return this.adminService.getIntegrationsAndHealth();
  }

  @Get('audit-logs')
  @ApiOperation({ summary: 'List platform-wide append-only audit logs' })
  async listAuditLogs(@Query('search') search?: string, @Query('limit') limit?: string) {
    return this.prisma.auditLog.findMany({
      where: search
        ? {
            OR: [
              { action: { contains: search, mode: 'insensitive' } },
              { resourceType: { contains: search, mode: 'insensitive' } },
            ],
          }
        : undefined,
      include: {
        user: { select: { email: true } },
        organization: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit ? Math.min(200, Number(limit)) : 100,
    });
  }

  @Get('settings')
  @ApiOperation({ summary: 'Get latest persisted global platform settings' })
  async getSettings() {
    const latest = await this.prisma.auditLog.findFirst({
      where: { action: 'ADMIN_PLATFORM_SETTINGS_UPDATED', resourceType: 'PlatformSettings' },
      orderBy: { createdAt: 'desc' },
    });
    const meta = (latest?.metadata ?? {}) as Record<string, unknown>;
    return {
      platformName:
        typeof meta.platformName === 'string' && meta.platformName.trim()
          ? meta.platformName.trim()
          : 'PromptToInvoice',
      maintenanceMode: Boolean(meta.maintenanceMode),
      maintenanceMessage:
        typeof meta.maintenanceMessage === 'string' && meta.maintenanceMessage.trim()
          ? meta.maintenanceMessage.trim()
          : 'Scheduled maintenance is currently in progress. Please save your work; some features may be temporarily unavailable.',
      updatedAt: latest?.createdAt?.toISOString() ?? null,
    };
  }

  @Post('settings')
  @ApiOperation({ summary: 'Record audited global platform setting update' })
  async updateSettings(
    @CurrentUser() admin: AuthUser,
    @Body() body: Record<string, unknown>,
  ) {
    const normalized = {
      platformName:
        typeof body.platformName === 'string' && body.platformName.trim()
          ? body.platformName.trim()
          : 'PromptToInvoice',
      maintenanceMode: Boolean(body.maintenanceMode),
      maintenanceMessage:
        typeof body.maintenanceMessage === 'string' && body.maintenanceMessage.trim()
          ? body.maintenanceMessage.trim()
          : 'Scheduled maintenance is currently in progress. Please save your work; some features may be temporarily unavailable.',
    };
    await this.audit.log({
      userId: admin.id,
      action: 'ADMIN_PLATFORM_SETTINGS_UPDATED',
      resourceType: 'PlatformSettings',
      metadata: normalized,
    });
    return { saved: true, settings: normalized };
  }
}
