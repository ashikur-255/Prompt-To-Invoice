import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { formatCurrency } from '@prompttoinvoice/invoice-engine';
import type { RenderInvoiceData } from './invoice-html.renderer';

export async function renderInvoicePdfBuffer(inv: RenderInvoiceData): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const navy = rgb(0.078, 0.141, 0.227);
  const slate = rgb(0.412, 0.459, 0.525);
  const dark = rgb(0.09, 0.125, 0.2);
  const border = rgb(0.894, 0.914, 0.941);
  const lightBlue = rgb(0.918, 0.945, 1);

  let page = pdfDoc.addPage([595.28, 841.89]); // A4
  const fmt = (val: string) => formatCurrency(val, inv.currency);

  let y = 780;
  page.drawText(inv.businessProfile.displayName, { x: 48, y, size: 18, font: fontBold, color: navy });
  page.drawText(`INVOICE ${inv.invoiceNumber}`, { x: 380, y, size: 16, font: fontBold, color: navy });

  y -= 18;
  page.drawText(inv.businessProfile.legalName, { x: 48, y, size: 10, font: fontRegular, color: slate });
  page.drawText(`Status: ${inv.status}`, { x: 380, y, size: 10, font: fontRegular, color: slate });

  y -= 14;
  if (inv.businessProfile.email) {
    page.drawText(inv.businessProfile.email, { x: 48, y, size: 10, font: fontRegular, color: slate });
  }
  page.drawText(`Issued: ${inv.issueDate.toISOString().slice(0, 10)}`, {
    x: 380,
    y,
    size: 10,
    font: fontRegular,
    color: slate,
  });

  y -= 14;
  page.drawText(`Due: ${inv.dueDate.toISOString().slice(0, 10)}`, {
    x: 380,
    y,
    size: 10,
    font: fontRegular,
    color: slate,
  });

  y -= 18;
  page.drawLine({ start: { x: 48, y }, end: { x: 547, y }, thickness: 1, color: border });

  y -= 24;
  page.drawText('BILL TO', { x: 48, y, size: 9, font: fontBold, color: slate });
  y -= 16;
  page.drawText(inv.client.name, { x: 48, y, size: 12, font: fontBold, color: dark });
  if (inv.client.companyName) {
    y -= 14;
    page.drawText(inv.client.companyName, { x: 48, y, size: 10, font: fontRegular, color: slate });
  }
  if (inv.client.email) {
    y -= 14;
    page.drawText(inv.client.email, { x: 48, y, size: 10, font: fontRegular, color: slate });
  }

  y -= 30;
  page.drawRectangle({ x: 48, y: y - 6, width: 499, height: 22, color: lightBlue });
  page.drawText('DESCRIPTION', { x: 56, y, size: 9, font: fontBold, color: navy });
  page.drawText('QTY', { x: 300, y, size: 9, font: fontBold, color: navy });
  page.drawText('UNIT PRICE', { x: 370, y, size: 9, font: fontBold, color: navy });
  page.drawText('TOTAL', { x: 470, y, size: 9, font: fontBold, color: navy });

  y -= 24;
  for (const item of inv.items) {
    if (y < 100) {
      page = pdfDoc.addPage([595.28, 841.89]);
      y = 780;
    }
    page.drawText(item.description.slice(0, 45), { x: 56, y, size: 10, font: fontRegular, color: dark });
    page.drawText(`${item.quantity} ${item.unit}`, { x: 300, y, size: 10, font: fontRegular, color: slate });
    page.drawText(fmt(item.unitPrice), { x: 370, y, size: 10, font: fontRegular, color: dark });
    page.drawText(fmt(item.totalAmount), { x: 470, y, size: 10, font: fontBold, color: dark });
    y -= 8;
    page.drawLine({ start: { x: 48, y }, end: { x: 547, y }, thickness: 0.5, color: border });
    y -= 16;
  }

  y -= 10;
  const drawSummary = (label: string, val: string, bold = false) => {
    page.drawText(label, { x: 350, y, size: bold ? 11 : 10, font: bold ? fontBold : fontRegular, color: bold ? navy : slate });
    page.drawText(val, { x: 470, y, size: bold ? 11 : 10, font: bold ? fontBold : fontRegular, color: bold ? navy : dark });
    y -= 18;
  };

  drawSummary('Subtotal', fmt(inv.subtotal));
  if (Number(inv.discountTotal) > 0) drawSummary('Discount', `-${fmt(inv.discountTotal)}`);
  if (Number(inv.taxTotal) > 0) drawSummary('Tax', fmt(inv.taxTotal));
  drawSummary('Total', fmt(inv.total), true);
  if (Number(inv.amountPaid) > 0) drawSummary('Amount Paid', `-${fmt(inv.amountPaid)}`);
  drawSummary('Balance Due', fmt(inv.outstandingBalance), true);

  if (inv.paymentInstructions) {
    y -= 12;
    page.drawText('Payment Instructions:', { x: 48, y, size: 10, font: fontBold, color: navy });
    y -= 14;
    page.drawText(inv.paymentInstructions.slice(0, 120), { x: 48, y, size: 9, font: fontRegular, color: slate });
  }

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}
