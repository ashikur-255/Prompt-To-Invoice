import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { PERMISSIONS } from '@prompttoinvoice/config';
import { createInvoiceSchema } from '@prompttoinvoice/validation';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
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
import { DocumentsService } from '../documents/documents.service';
import { EmailService } from '../email/email.module';
import { InvoicesService } from './invoices.service';

@ApiTags('Invoices')
@ApiBearerAuth()
@ApiHeader({ name: 'x-organization-id', required: true })
@UseGuards(AuthGuard, TenantGuard, PermissionsGuard)
@Controller('invoices')
export class InvoicesController {
  constructor(
    private readonly service: InvoicesService,
    private readonly documents: DocumentsService,
    private readonly email: EmailService,
  ) {}

  @Get()
  @RequirePermissions(PERMISSIONS.INVOICE_READ)
  @ApiOperation({ summary: 'List invoices with filters, sorting, and pagination' })
  async list(
    @CurrentTenant() tenant: TenantContext,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('paymentStatus') paymentStatus?: string,
    @Query('clientId') clientId?: string,
    @Query('businessProfileId') businessProfileId?: string,
    @Query('currency') currency?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.service.list(tenant.organizationId, {
      search,
      status,
      paymentStatus,
      clientId,
      businessProfileId,
      currency,
      fromDate,
      toDate,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
  }

  @Post()
  @RequirePermissions(PERMISSIONS.INVOICE_WRITE)
  @ApiOperation({ summary: 'Create a draft invoice with deterministic calculation' })
  async create(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createInvoiceSchema))
    body: z.infer<typeof createInvoiceSchema>,
  ) {
    return this.service.create(tenant.organizationId, user.id, body);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.INVOICE_READ)
  @ApiOperation({ summary: 'Get invoice details, line items, taxes, and audit events' })
  async getById(@CurrentTenant() tenant: TenantContext, @Param('id') id: string) {
    return this.service.getById(tenant.organizationId, id);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.INVOICE_WRITE)
  @ApiOperation({ summary: 'Update a draft invoice' })
  async updateDraft(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(createInvoiceSchema))
    body: z.infer<typeof createInvoiceSchema>,
  ) {
    return this.service.updateDraft(tenant.organizationId, user.id, id, body);
  }

  @Post(':id/issue')
  @RequirePermissions(PERMISSIONS.INVOICE_ISSUE)
  @ApiOperation({ summary: 'Issue a draft invoice and lock immutable snapshot' })
  async issue(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.service.issue(tenant.organizationId, user.id, id);
  }

  @Post(':id/void')
  @RequirePermissions(PERMISSIONS.INVOICE_VOID)
  @ApiOperation({ summary: 'Void an unpaid invoice' })
  async voidInvoice(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body('reason') reason?: string,
  ) {
    return this.service.voidInvoice(tenant.organizationId, user.id, id, reason);
  }

  @Post(':id/duplicate')
  @RequirePermissions(PERMISSIONS.INVOICE_WRITE)
  @ApiOperation({ summary: 'Duplicate an invoice into a new draft' })
  async duplicate(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.service.duplicate(tenant.organizationId, user.id, id);
  }

  @Post(':id/credit-note')
  @RequirePermissions(PERMISSIONS.INVOICE_VOID)
  @ApiOperation({ summary: 'Issue a credit note against a finalized invoice' })
  async creditNote(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { amount: string; reason: string },
  ) {
    return this.service.createCreditNote(tenant.organizationId, user.id, id, body);
  }

  @Post(':id/send')
  @RequirePermissions(PERMISSIONS.INVOICE_ISSUE)
  @ApiOperation({ summary: 'Generate invoice document and send email to client' })
  async sendInvoiceEmail(
    @CurrentTenant() tenant: TenantContext,
    @Param('id') id: string,
    @Body('recipientEmail') recipientEmail?: string,
  ) {
    const invoice = await this.service.getById(tenant.organizationId, id);
    const to = recipientEmail || invoice.client.email;
    if (!to) {
      throw new BadRequestException('Recipient email is required');
    }
    const doc = await this.documents.generateInvoiceDocumentHtml(tenant.organizationId, id);
    return this.email.send({
      organizationId: tenant.organizationId,
      invoiceId: invoice.id,
      to,
      subject: `Invoice ${invoice.invoiceNumber} from ${invoice.businessProfile.displayName}`,
      html: doc.html,
      templateName: 'invoice-delivery',
    });
  }
}
