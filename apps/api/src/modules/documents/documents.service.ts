import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { renderInvoiceHtml, type RenderInvoiceData } from './invoice-html.renderer';
import { renderInvoicePdfBuffer } from './invoice-pdf.renderer';
import type { SupportedCurrency } from '@prompttoinvoice/config';
import type { InvoiceTemplateType } from '@prompttoinvoice/shared-types';

@Injectable()
export class DocumentsService {
  constructor(private readonly prisma: PrismaService) {}

  private async loadRenderData(organizationId: string, invoiceId: string): Promise<RenderInvoiceData & { id: string }> {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id: invoiceId, organizationId },
      include: {
        businessProfile: true,
        client: true,
        items: { orderBy: { sortOrder: 'asc' } },
        taxes: true,
      },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');

    return {
      id: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      status: invoice.status,
      template: invoice.template as InvoiceTemplateType,
      currency: invoice.currency as SupportedCurrency,
      issueDate: invoice.issueDate,
      dueDate: invoice.dueDate,
      subtotal: invoice.subtotal.toString(),
      discountTotal: invoice.discountTotal.toString(),
      taxTotal: invoice.taxTotal.toString(),
      total: invoice.total.toString(),
      amountPaid: invoice.amountPaid.toString(),
      outstandingBalance: invoice.outstandingBalance.toString(),
      paymentInstructions: invoice.paymentInstructions,
      notes: invoice.notes,
      terms: invoice.terms,
      businessProfile: invoice.businessProfile,
      client: invoice.client,
      items: invoice.items.map((i) => ({
        description: i.description,
        quantity: i.quantity.toString(),
        unit: i.unit,
        unitPrice: i.unitPrice.toString(),
        taxRate: i.taxRate.toString(),
        totalAmount: i.totalAmount.toString(),
      })),
      taxes: invoice.taxes.map((t) => ({
        label: t.label,
        rate: t.rate.toString(),
        taxAmount: t.taxAmount.toString(),
      })),
    };
  }

  async generateInvoiceDocumentHtml(organizationId: string, invoiceId: string) {
    const data = await this.loadRenderData(organizationId, invoiceId);
    const html = renderInvoiceHtml(data);

    const storageKey = `invoices/${organizationId}/${data.invoiceNumber}.html`;
    await this.prisma.document.upsert({
      where: { storageKey },
      update: { sizeBytes: Buffer.byteLength(html, 'utf8') },
      create: {
        organizationId,
        invoiceId: data.id,
        storageKey,
        fileName: `${data.invoiceNumber}.html`,
        mimeType: 'text/html',
        sizeBytes: Buffer.byteLength(html, 'utf8'),
      },
    });

    return {
      fileName: `${data.invoiceNumber}.html`,
      html,
    };
  }

  async generateInvoicePdf(organizationId: string, invoiceId: string) {
    const data = await this.loadRenderData(organizationId, invoiceId);
    const buffer = await renderInvoicePdfBuffer(data);

    const storageKey = `invoices/${organizationId}/${data.invoiceNumber}.pdf`;
    await this.prisma.document.upsert({
      where: { storageKey },
      update: { sizeBytes: buffer.length },
      create: {
        organizationId,
        invoiceId: data.id,
        storageKey,
        fileName: `${data.invoiceNumber}.pdf`,
        mimeType: 'application/pdf',
        sizeBytes: buffer.length,
      },
    });

    return {
      fileName: `${data.invoiceNumber}.pdf`,
      buffer,
    };
  }
}
