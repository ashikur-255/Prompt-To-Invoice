import Decimal from 'decimal.js';
import { CURRENCY_CONFIG, type SupportedCurrency } from '@prompttoinvoice/config';
import type { DiscountType, TaxPricingMode } from '@prompttoinvoice/shared-types';

Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

export interface LineItemCalculationInput {
  description: string;
  quantity: string | number;
  unit?: string;
  unitPrice: string | number;
  discountType?: DiscountType;
  discountValue?: string | number;
  taxRate?: string | number; // percentage e.g. "20" for 20%
  taxLabel?: string;
}

export interface InvoiceTaxInput {
  label: string;
  rate: string | number; // percentage e.g. "10" for 10%
}

export interface InvoiceCalculationInput {
  currency: SupportedCurrency;
  items: LineItemCalculationInput[];
  discountType?: DiscountType;
  discountValue?: string | number;
  taxMode?: TaxPricingMode;
  invoiceTaxes?: InvoiceTaxInput[];
  amountPaid?: string | number;
}

export interface CalculatedLineItem {
  description: string;
  quantity: string;
  unit: string;
  unitPrice: string;
  grossAmount: string;
  discountAmount: string;
  netAmount: string;
  taxRate: string;
  taxLabel?: string;
  taxAmount: string;
  totalAmount: string;
}

export interface TaxBreakdownItem {
  label: string;
  rate: string;
  taxableAmount: string;
  taxAmount: string;
}

export interface InvoiceCalculationResult {
  currency: SupportedCurrency;
  decimalPlaces: number;
  taxMode: TaxPricingMode;
  items: CalculatedLineItem[];
  subtotal: string;
  itemDiscountTotal: string;
  invoiceDiscountAmount: string;
  totalDiscount: string;
  taxableSubtotal: string;
  taxBreakdown: TaxBreakdownItem[];
  taxTotal: string;
  total: string;
  amountPaid: string;
  outstandingBalance: string;
}

function toDec(val: string | number | undefined | null, fallback = '0'): Decimal {
  if (val === undefined || val === null || val === '') return new Decimal(fallback);
  const d = new Decimal(val);
  if (!d.isFinite()) throw new Error(`Invalid numeric value: ${String(val)}`);
  return d;
}

function roundCurrency(val: Decimal, decimals: number): Decimal {
  return val.toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP);
}

function computeDiscount(base: Decimal, type?: DiscountType, value?: string | number): Decimal {
  if (!type || value === undefined || value === null || value === '') {
    return new Decimal(0);
  }
  const discVal = toDec(value);
  if (discVal.lt(0)) throw new Error('Discount value cannot be negative');

  if (type === 'PERCENTAGE') {
    if (discVal.gt(100)) throw new Error('Percentage discount cannot exceed 100%');
    return base.mul(discVal).div(100);
  }
  return Decimal.min(base, discVal);
}

export function calculateInvoice(input: InvoiceCalculationInput): InvoiceCalculationResult {
  const currencyCfg = CURRENCY_CONFIG[input.currency];
  if (!currencyCfg) {
    throw new Error(`Unsupported currency: ${input.currency}`);
  }
  const dp = currencyCfg.decimalPlaces;
  const taxMode: TaxPricingMode = input.taxMode ?? 'EXCLUSIVE';

  let subtotalAcc = new Decimal(0);
  let itemDiscountAcc = new Decimal(0);
  let lineTaxAcc = new Decimal(0);

  const taxMap = new Map<string, { label: string; rate: Decimal; taxable: Decimal; tax: Decimal }>();

  const calculatedItems: CalculatedLineItem[] = input.items.map((item) => {
    const qty = toDec(item.quantity);
    const price = toDec(item.unitPrice);
    if (qty.lt(0) || price.lt(0)) {
      throw new Error('Quantity and unit price must be non-negative');
    }

    const gross = roundCurrency(qty.mul(price), dp);
    const itemDiscount = roundCurrency(
      computeDiscount(gross, item.discountType, item.discountValue),
      dp,
    );
    const afterDiscount = gross.minus(itemDiscount);

    const taxRate = toDec(item.taxRate);
    if (taxRate.lt(0) || taxRate.gt(100)) {
      throw new Error('Tax rate must be between 0 and 100');
    }

    let netAmount: Decimal;
    let taxAmount: Decimal;
    let lineTotal: Decimal;

    if (taxRate.gt(0)) {
      if (taxMode === 'INCLUSIVE') {
        const divisor = new Decimal(1).plus(taxRate.div(100));
        netAmount = roundCurrency(afterDiscount.div(divisor), dp);
        taxAmount = afterDiscount.minus(netAmount);
        lineTotal = afterDiscount;
      } else {
        netAmount = afterDiscount;
        taxAmount = roundCurrency(netAmount.mul(taxRate).div(100), dp);
        lineTotal = netAmount.plus(taxAmount);
      }

      const taxKey = `${item.taxLabel ?? 'Tax'}@${taxRate.toFixed(4)}`;
      const existing = taxMap.get(taxKey);
      if (existing) {
        existing.taxable = existing.taxable.plus(netAmount);
        existing.tax = existing.tax.plus(taxAmount);
      } else {
        taxMap.set(taxKey, {
          label: item.taxLabel ?? 'Tax',
          rate: taxRate,
          taxable: netAmount,
          tax: taxAmount,
        });
      }
    } else {
      netAmount = afterDiscount;
      taxAmount = new Decimal(0);
      lineTotal = netAmount;
    }

    subtotalAcc = subtotalAcc.plus(netAmount);
    itemDiscountAcc = itemDiscountAcc.plus(itemDiscount);
    lineTaxAcc = lineTaxAcc.plus(taxAmount);

    return {
      description: item.description,
      quantity: qty.toString(),
      unit: item.unit ?? 'unit',
      unitPrice: price.toFixed(dp),
      grossAmount: gross.toFixed(dp),
      discountAmount: itemDiscount.toFixed(dp),
      netAmount: netAmount.toFixed(dp),
      taxRate: taxRate.toString(),
      taxLabel: item.taxLabel,
      taxAmount: taxAmount.toFixed(dp),
      totalAmount: lineTotal.toFixed(dp),
    };
  });

  const invoiceDiscountAmount = roundCurrency(
    computeDiscount(subtotalAcc, input.discountType, input.discountValue),
    dp,
  );
  const taxableSubtotal = Decimal.max(new Decimal(0), subtotalAcc.minus(invoiceDiscountAmount));

  let invoiceLevelTaxAcc = new Decimal(0);
  if (input.invoiceTaxes && input.invoiceTaxes.length > 0 && taxableSubtotal.gt(0)) {
    for (const invTax of input.invoiceTaxes) {
      const rate = toDec(invTax.rate);
      if (rate.lt(0) || rate.gt(100)) {
        throw new Error('Invoice tax rate must be between 0 and 100');
      }
      if (rate.gt(0)) {
        const amt =
          taxMode === 'INCLUSIVE'
            ? roundCurrency(
                taxableSubtotal.minus(taxableSubtotal.div(new Decimal(1).plus(rate.div(100)))),
                dp,
              )
            : roundCurrency(taxableSubtotal.mul(rate).div(100), dp);
        invoiceLevelTaxAcc = invoiceLevelTaxAcc.plus(amt);

        const taxKey = `${invTax.label}@${rate.toFixed(4)}`;
        const existing = taxMap.get(taxKey);
        if (existing) {
          existing.taxable = existing.taxable.plus(taxableSubtotal);
          existing.tax = existing.tax.plus(amt);
        } else {
          taxMap.set(taxKey, {
            label: invTax.label,
            rate,
            taxable: taxableSubtotal,
            tax: amt,
          });
        }
      }
    }
  }

  const taxTotal = lineTaxAcc.plus(invoiceLevelTaxAcc);
  const total =
    taxMode === 'INCLUSIVE' && (!input.invoiceTaxes || input.invoiceTaxes.length === 0)
      ? taxableSubtotal.plus(lineTaxAcc)
      : taxableSubtotal.plus(taxTotal);

  const amountPaid = roundCurrency(toDec(input.amountPaid), dp);
  if (amountPaid.lt(0)) {
    throw new Error('Amount paid cannot be negative');
  }
  const outstandingBalance = Decimal.max(new Decimal(0), total.minus(amountPaid));

  const taxBreakdown: TaxBreakdownItem[] = Array.from(taxMap.values()).map((t) => ({
    label: t.label,
    rate: t.rate.toString(),
    taxableAmount: roundCurrency(t.taxable, dp).toFixed(dp),
    taxAmount: roundCurrency(t.tax, dp).toFixed(dp),
  }));

  return {
    currency: input.currency,
    decimalPlaces: dp,
    taxMode,
    items: calculatedItems,
    subtotal: subtotalAcc.toFixed(dp),
    itemDiscountTotal: itemDiscountAcc.toFixed(dp),
    invoiceDiscountAmount: invoiceDiscountAmount.toFixed(dp),
    totalDiscount: itemDiscountAcc.plus(invoiceDiscountAmount).toFixed(dp),
    taxableSubtotal: taxableSubtotal.toFixed(dp),
    taxBreakdown,
    taxTotal: taxTotal.toFixed(dp),
    total: total.toFixed(dp),
    amountPaid: amountPaid.toFixed(dp),
    outstandingBalance: outstandingBalance.toFixed(dp),
  };
}

export function formatCurrency(amount: string | number, currency: SupportedCurrency): string {
  const cfg = CURRENCY_CONFIG[currency];
  const dec = roundCurrency(toDec(amount), cfg.decimalPlaces);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: cfg.code,
    minimumFractionDigits: cfg.decimalPlaces,
    maximumFractionDigits: cfg.decimalPlaces,
  }).format(Number(dec.toFixed(cfg.decimalPlaces)));
}
