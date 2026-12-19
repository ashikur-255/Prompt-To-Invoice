import { calculateInvoice } from '@prompttoinvoice/invoice-engine';
import { extractInvoiceWithDevFallback } from './ai-fallback.util';

describe('AI Invoice Extraction + Deterministic Calculation', () => {
  it('extracts the Sarah Johnson prompt and computes exact totals via invoice-engine', () => {
    const prompt =
      'Create an invoice for Sarah Johnson. I completed 20 hours of SEO consulting at $50 per hour and wrote 5 blog articles at $100 each. Apply a 5% discount. Payment is due in 15 days.';

    const extracted = extractInvoiceWithDevFallback(prompt);
    expect(extracted.clientName).toBe('Sarah Johnson');
    expect(extracted.currency).toBe('USD');
    expect(extracted.paymentTermsDays).toBe(15);
    expect(extracted.discountType).toBe('PERCENTAGE');
    expect(extracted.discountValue).toBe('5');
    expect(extracted.items).toHaveLength(2);
    expect(extracted.items[0]).toMatchObject({
      quantity: '20',
      unitPrice: '50',
    });
    expect(extracted.items[1]).toMatchObject({
      quantity: '5',
      unitPrice: '100',
    });

    const calc = calculateInvoice({
      currency: extracted.currency,
      items: extracted.items,
      discountType: extracted.discountType,
      discountValue: extracted.discountValue,
    });

    expect(calc.subtotal).toBe('1500.00');
    expect(calc.invoiceDiscountAmount).toBe('75.00');
    expect(calc.total).toBe('1425.00');
  });

  it('detects missing fields and generates clarification questions', () => {
    const extracted = extractInvoiceWithDevFallback('Create an invoice for some work');
    expect(extracted.missingFields).toContain('clientName');
    expect(extracted.missingFields).toContain('items');
    expect(extracted.clarificationQuestions.length).toBeGreaterThan(0);
  });
});
