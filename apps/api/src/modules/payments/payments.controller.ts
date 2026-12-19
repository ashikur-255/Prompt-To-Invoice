import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '@prompttoinvoice/config';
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
import { PaymentsService } from './payments.service';

@ApiTags('Payments')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly service: PaymentsService) {}

  @Get('public/:token')
  @ApiOperation({ summary: 'Publicly view an issued invoice via secure payment link token' })
  async getPublicInvoice(@Param('token') token: string) {
    return this.service.getPublicInvoiceByToken(token);
  }

  @Post('public/:token/pay')
  @ApiOperation({ summary: 'Process customer online payment for an issued invoice link' })
  async payPublicInvoice(
    @Param('token') token: string,
    @Body()
    body: {
      amount?: string;
      method?: 'CARD' | 'BANK_TRANSFER';
      cardLast4?: string;
      cardBrand?: string;
      cardholderName?: string;
    },
  ) {
    return this.service.payPublicInvoice(token, body);
  }

  @Get()
  @UseGuards(AuthGuard, TenantGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.PAYMENT_READ)
  @ApiBearerAuth()
  @ApiHeader({ name: 'x-organization-id', required: true })
  @ApiOperation({ summary: 'List payments for organization' })
  async list(
    @CurrentTenant() tenant: TenantContext,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.service.list(
      tenant.organizationId,
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
    );
  }

  @Post('invoices/:invoiceId/record')
  @UseGuards(AuthGuard, TenantGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.PAYMENT_WRITE)
  @ApiBearerAuth()
  @ApiHeader({ name: 'x-organization-id', required: true })
  @ApiOperation({ summary: 'Record a full or partial payment against an invoice' })
  async recordPayment(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() user: AuthUser,
    @Param('invoiceId') invoiceId: string,
    @Body()
    body: {
      amount: string;
      method?: 'CARD' | 'BANK_TRANSFER' | 'CASH' | 'CHECK' | 'OTHER';
      notes?: string;
    },
  ) {
    return this.service.recordInvoicePayment(tenant.organizationId, user.id, invoiceId, {
      amount: body.amount,
      method: body.method ?? 'BANK_TRANSFER',
      notes: body.notes,
    });
  }
}
