import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '@prompttoinvoice/config';
import { AuthGuard } from '../../guards/auth.guard';
import { TenantGuard } from '../../guards/tenant.guard';
import { PermissionsGuard } from '../../guards/permissions.guard';
import { CurrentTenant, RequirePermissions, TenantContext } from '../../common/decorators/auth.decorator';
import { AnalyticsService } from './analytics.service';

@ApiTags('Analytics')
@ApiBearerAuth()
@ApiHeader({ name: 'x-organization-id', required: true })
@UseGuards(AuthGuard, TenantGuard, PermissionsGuard)
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly service: AnalyticsService) {}

  @Get('dashboard')
  @RequirePermissions(PERMISSIONS.ANALYTICS_READ)
  @ApiOperation({ summary: 'Get currency-aware dashboard metrics and status distribution' })
  async getDashboard(
    @CurrentTenant() tenant: TenantContext,
    @Query('currency') currency?: 'USD' | 'EUR',
    @Query('businessProfileId') businessProfileId?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    return this.service.getDashboardSummary(tenant.organizationId, {
      currency,
      businessProfileId,
      fromDate,
      toDate,
    });
  }
}
