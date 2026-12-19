import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { PERMISSIONS } from '@prompttoinvoice/config';
import { PrismaService } from '../../database/prisma.service';
import { AuthGuard } from '../../guards/auth.guard';
import { TenantGuard } from '../../guards/tenant.guard';
import { PermissionsGuard } from '../../guards/permissions.guard';
import { CurrentTenant, RequirePermissions, TenantContext } from '../../common/decorators/auth.decorator';

@ApiTags('Recurring Invoices')
@ApiBearerAuth()
@ApiHeader({ name: 'x-organization-id', required: true })
@UseGuards(AuthGuard, TenantGuard, PermissionsGuard)
@Controller('recurring-invoices')
export class RecurringInvoicesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.INVOICE_READ)
  @ApiOperation({ summary: 'List recurring invoice schedules' })
  async list(@CurrentTenant() tenant: TenantContext) {
    return this.prisma.recurringInvoiceRule.findMany({
      where: { organizationId: tenant.organizationId },
      include: {
        client: { select: { id: true, name: true } },
        businessProfile: { select: { id: true, displayName: true } },
      },
      orderBy: { nextRunAt: 'asc' },
    });
  }

  @Post()
  @RequirePermissions(PERMISSIONS.INVOICE_WRITE)
  @ApiOperation({ summary: 'Create a recurring invoice schedule' })
  async create(
    @CurrentTenant() tenant: TenantContext,
    @Body()
    body: {
      businessProfileId: string;
      clientId: string;
      frequency: 'WEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'CUSTOM';
      nextRunAt: string;
      autoSend?: boolean;
      templatePayload: Record<string, unknown>;
    },
  ) {
    return this.prisma.recurringInvoiceRule.create({
      data: {
        organizationId: tenant.organizationId,
        businessProfileId: body.businessProfileId,
        clientId: body.clientId,
        frequency: body.frequency,
        nextRunAt: new Date(body.nextRunAt),
        autoSend: body.autoSend ?? false,
        templatePayload: body.templatePayload as Prisma.InputJsonValue,
      },
    });
  }

  @Patch(':id/toggle')
  @RequirePermissions(PERMISSIONS.INVOICE_WRITE)
  @ApiOperation({ summary: 'Pause or resume a recurring invoice schedule' })
  async toggle(
    @CurrentTenant() tenant: TenantContext,
    @Param('id') id: string,
    @Body('active') active: boolean,
  ) {
    return this.prisma.recurringInvoiceRule.updateMany({
      where: { id, organizationId: tenant.organizationId },
      data: { active },
    });
  }
}
