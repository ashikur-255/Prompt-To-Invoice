import { Controller, Get, Header, Param, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { PERMISSIONS } from '@prompttoinvoice/config';
import { AuthGuard } from '../../guards/auth.guard';
import { TenantGuard } from '../../guards/tenant.guard';
import { PermissionsGuard } from '../../guards/permissions.guard';
import { CurrentTenant, RequirePermissions, TenantContext } from '../../common/decorators/auth.decorator';
import { DocumentsService } from './documents.service';

@ApiTags('Documents')
@ApiBearerAuth()
@ApiHeader({ name: 'x-organization-id', required: true })
@UseGuards(AuthGuard, TenantGuard, PermissionsGuard)
@Controller('documents')
export class DocumentsController {
  constructor(private readonly service: DocumentsService) {}

  @Get('invoices/:id/preview')
  @RequirePermissions(PERMISSIONS.INVOICE_READ)
  @Header('Content-Type', 'text/html; charset=utf-8')
  @ApiOperation({ summary: 'Render printable invoice HTML document' })
  async previewInvoice(@CurrentTenant() tenant: TenantContext, @Param('id') id: string) {
    const doc = await this.service.generateInvoiceDocumentHtml(tenant.organizationId, id);
    return doc.html;
  }

  @Get('invoices/:id/pdf')
  @RequirePermissions(PERMISSIONS.INVOICE_READ)
  @ApiOperation({ summary: 'Generate and download invoice PDF binary' })
  async downloadPdf(
    @CurrentTenant() tenant: TenantContext,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const pdf = await this.service.generateInvoicePdf(tenant.organizationId, id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${pdf.fileName}"`);
    res.send(pdf.buffer);
  }
}
