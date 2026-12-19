import { describe, it, expect } from 'vitest';
import { calculateInvoice, formatCurrency } from './index';

describe('calculateInvoice', () => {
  it('computes the prompt example accurately (20h @ $50 + 5 @ $100, 5% discount)', () => {
    const result = calculateInvoice({
      currency: 'USD',
      items: [
        { description: 'SEO consulting', quantity: '20', unit: 'hours', unitPrice: '50' },
        { description: 'Blog articles', quantity: '5', unit: 'articles', unitPrice: '100' },
      ],
      discountType: 'PERCENTAGE',
      discountValue: '5',
    });

    expect(result.subtotal).toBe('1500.00');
    expect(result.invoiceDiscountAmount).toBe('75.00');
    expect(result.taxableSubtotal).toBe('1425.00');
    expect(result.taxTotal).toBe('0.00');
    expect(result.total).toBe('1425.00');
    expect(result.outstandingBalance).toBe('1425.00');
  });

  it('handles decimal quantities and floating-point-prone numbers without drift', () => {
    const result = calculateInvoice({
      currency: 'EUR',
      items: [
        { description: 'Design sprint', quantity: '1.5', unitPrice: '0.10' },
        { description: 'Review', quantity: '2', unitPrice: '0.20' },
      ],
    });
    expect(result.subtotal).toBe('0.55');
    expect(result.total).toBe('0.55');
  });

  it('computes exclusive line-level and invoice-level taxes', () => {
    const result = calculateInvoice({
      currency: 'EUR',
      taxMode: 'EXCLUSIVE',
      items: [
        { description: 'Web development', quantity: '10', unitPrice: '100', taxRate: '20', taxLabel: 'VAT' },
      ],
      invoiceTaxes: [{ label: 'City Levy', rate: '2' }],
    });
    expect(result.subtotal).toBe('1000.00');
    expect(result.taxTotal).toBe('220.00');
    expect(result.total).toBe('1220.00');
  });

  it('computes tax-inclusive pricing accurately', () => {
    const result = calculateInvoice({
      currency: 'EUR',
      taxMode: 'INCLUSIVE',
      items: [
        { description: 'Consulting', quantity: '1', unitPrice: '120', taxRate: '20', taxLabel: 'VAT' },
      ],
    });
    expect(result.items[0].netAmount).toBe('100.00');
    expect(result.items[0].taxAmount).toBe('20.00');
    expect(result.total).toBe('120.00');
  });

  it('tracks partial payments and outstanding balance', () => {
    const result = calculateInvoice({
      currency: 'USD',
      items: [{ description: 'Retainer', quantity: '1', unitPrice: '1000' }],
      amountPaid: '350.50',
    });
    expect(result.total).toBe('1000.00');
    expect(result.amountPaid).toBe('350.50');
    expect(result.outstandingBalance).toBe('649.50');
  });

  it('rejects negative quantities or invalid percentages', () => {
    expect(() =>
      calculateInvoice({
        currency: 'USD',
        items: [{ description: 'Bad', quantity: '-1', unitPrice: '100' }],
      }),
    ).toThrow();

    expect(() =>
      calculateInvoice({
        currency: 'USD',
        items: [{ description: 'Bad', quantity: '1', unitPrice: '100' }],
        discountType: 'PERCENTAGE',
        discountValue: '110',
      }),
    ).toThrow();
  });

  it('formats currency properly', () => {
    expect(formatCurrency('1425.00', 'USD')).toBe('$1,425.00');
    expect(formatCurrency('120.50', 'EUR')).toBe('€120.50');
  });
});
