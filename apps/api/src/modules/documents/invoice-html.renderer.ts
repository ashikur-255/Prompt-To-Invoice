import { formatCurrency } from '@prompttoinvoice/invoice-engine';
import type { SupportedCurrency } from '@prompttoinvoice/config';
import type { InvoiceTemplateType } from '@prompttoinvoice/shared-types';

export interface RenderInvoiceData {
  invoiceNumber: string;
  status: string;
  template: InvoiceTemplateType;
  currency: SupportedCurrency;
  issueDate: Date;
  dueDate: Date;
  subtotal: string;
  discountTotal: string;
  taxTotal: string;
  total: string;
  amountPaid: string;
  outstandingBalance: string;
  paymentInstructions?: string | null;
  notes?: string | null;
  terms?: string | null;
  businessProfile: {
    legalName: string;
    displayName: string;
    email?: string | null;
    phone?: string | null;
    addressLine1?: string | null;
    city?: string | null;
    country: string;
    taxId?: string | null;
    vatId?: string | null;
  };
  client: {
    name: string;
    companyName?: string | null;
    email?: string | null;
    billingAddressLine1?: string | null;
    billingCity?: string | null;
    country: string;
    taxId?: string | null;
  };
  items: Array<{
    description: string;
    quantity: string;
    unit: string;
    unitPrice: string;
    taxRate: string;
    totalAmount: string;
  }>;
  taxes: Array<{
    label: string;
    rate: string;
    taxAmount: string;
  }>;
}

const TEMPLATE_ACCENTS: Record<InvoiceTemplateType, { primary: string; bg: string }> = {
  MINIMAL: { primary: '#172033', bg: '#F7F9FC' },
  PROFESSIONAL: { primary: '#14243A', bg: '#EAF1FF' },
  MODERN: { primary: '#356AE6', bg: '#EAF1FF' },
  CORPORATE: { primary: '#0F172A', bg: '#F1F5F9' },
  ELEGANT: { primary: '#1E293B', bg: '#F8FAFC' },
};

function esc(str: string | null | undefined): string {
  return (str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderInvoiceHtml(inv: RenderInvoiceData): string {
  const accent = TEMPLATE_ACCENTS[inv.template] ?? TEMPLATE_ACCENTS.PROFESSIONAL;
  const fmt = (val: string) => formatCurrency(val, inv.currency);

  const itemRows = inv.items
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 8px;border-bottom:1px solid #E4E9F0;">${esc(item.description)}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #E4E9F0;text-align:right;">${esc(item.quantity)} ${esc(item.unit)}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #E4E9F0;text-align:right;">${fmt(item.unitPrice)}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #E4E9F0;text-align:right;font-weight:600;">${fmt(item.totalAmount)}</td>
      </tr>`,
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Invoice ${esc(inv.invoiceNumber)}</title>
  <style>
    body { font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif; color: #172033; margin: 0; padding: 40px; }
    .header { display: flex; justify-content: space-between; margin-bottom: 32px; border-bottom: 2px solid ${accent.primary}; padding-bottom: 20px; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; background: ${accent.bg}; color: ${accent.primary}; font-size: 12px; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; margin-top: 24px; font-size: 14px; }
    th { text-align: left; padding: 10px 8px; background: ${accent.bg}; color: ${accent.primary}; font-size: 12px; text-transform: uppercase; }
    .totals { margin-top: 24px; width: 320px; margin-left: auto; font-size: 14px; }
    .totals-row { display: flex; justify-content: space-between; padding: 6px 0; }
    .totals-grand { border-top: 2px solid ${accent.primary}; font-weight: 700; font-size: 16px; padding-top: 10px; margin-top: 6px; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1 style="margin:0;color:${accent.primary};font-size:24px;">${esc(inv.businessProfile.displayName)}</h1>
      <p style="margin:4px 0;font-size:13px;color:#697586;">${esc(inv.businessProfile.legalName)}</p>
      <p style="margin:2px 0;font-size:12px;color:#697586;">${esc(inv.businessProfile.email)} ${inv.businessProfile.taxId ? `· Tax ID: ${esc(inv.businessProfile.taxId)}` : ''}</p>
    </div>
    <div style="text-align:right;">
      <div class="badge">${esc(inv.status)}</div>
      <h2 style="margin:8px 0 4px 0;font-size:20px;">INVOICE ${esc(inv.invoiceNumber)}</h2>
      <p style="margin:2px 0;font-size:12px;color:#697586;">Issued: ${inv.issueDate.toISOString().slice(0, 10)}</p>
      <p style="margin:2px 0;font-size:12px;color:#697586;">Due: ${inv.dueDate.toISOString().slice(0, 10)}</p>
    </div>
  </div>

  <div style="margin-bottom:24px;">
    <p style="margin:0 0 4px 0;font-size:12px;text-transform:uppercase;color:#697586;font-weight:600;">Bill To</p>
    <p style="margin:0;font-weight:600;font-size:15px;">${esc(inv.client.name)}</p>
    ${inv.client.companyName ? `<p style="margin:2px 0;font-size:13px;color:#697586;">${esc(inv.client.companyName)}</p>` : ''}
    ${inv.client.email ? `<p style="margin:2px 0;font-size:13px;color:#697586;">${esc(inv.client.email)}</p>` : ''}
  </div>

  <table>
    <thead>
      <tr>
        <th>Description</th>
        <th style="text-align:right;">Qty</th>
        <th style="text-align:right;">Unit Price</th>
        <th style="text-align:right;">Total</th>
      </tr>
    </thead>
    <tbody>
      ${itemRows}
    </tbody>
  </table>

  <div class="totals">
    <div class="totals-row"><span>Subtotal</span><span>${fmt(inv.subtotal)}</span></div>
    ${Number(inv.discountTotal) > 0 ? `<div class="totals-row"><span>Discount</span><span>-${fmt(inv.discountTotal)}</span></div>` : ''}
    ${Number(inv.taxTotal) > 0 ? `<div class="totals-row"><span>Tax</span><span>${fmt(inv.taxTotal)}</span></div>` : ''}
    <div class="totals-row totals-grand"><span>Total</span><span>${fmt(inv.total)}</span></div>
    ${Number(inv.amountPaid) > 0 ? `<div class="totals-row"><span>Amount Paid</span><span>-${fmt(inv.amountPaid)}</span></div>` : ''}
    <div class="totals-row" style="font-weight:600;color:${accent.primary};"><span>Balance Due</span><span>${fmt(inv.outstandingBalance)}</span></div>
  </div>

  ${inv.paymentInstructions ? `<div style="margin-top:32px;font-size:13px;"><strong>Payment Instructions:</strong><p style="color:#697586;">${esc(inv.paymentInstructions)}</p></div>` : ''}
  ${inv.notes ? `<div style="margin-top:16px;font-size:13px;"><strong>Notes:</strong><p style="color:#697586;">${esc(inv.notes)}</p></div>` : ''}
  ${inv.terms ? `<div style="margin-top:16px;font-size:13px;"><strong>Terms:</strong><p style="color:#697586;">${esc(inv.terms)}</p></div>` : ''}
</body>
</html>`;
}
