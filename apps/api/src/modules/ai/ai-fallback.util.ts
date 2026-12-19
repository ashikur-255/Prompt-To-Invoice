import { z } from 'zod';
import { aiExtractedInvoiceSchema } from '@prompttoinvoice/validation';

export type ExtractedInvoicePayload = z.infer<typeof aiExtractedInvoiceSchema>;

/**
 * Development fallback extractor used ONLY when OPENAI_API_KEY is not configured.
 * Extracts client name, currency, line items, discount, and payment terms from natural language.
 */
export function extractInvoiceWithDevFallback(prompt: string): ExtractedInvoicePayload {
  const currency: 'USD' | 'EUR' = /€|eur\b|euro/i.test(prompt) ? 'EUR' : 'USD';

  const clientMatch = prompt.match(/(?:[Ii]nvoice\s+[Ff]or|[Bb]ill\s+[Tt]o|[Cc]lient[:\s]+)\s*([A-Z][A-Za-z0-9\s.&'-]{1,60}?)(?=[.,;\n]|$|\s+for\s+|\s+[Ii]\s+)/);
  const clientName = clientMatch?.[1]?.trim();

  const dueMatch = prompt.match(/(?:due\s+in|net)\s+(\d+)\s+days?/i);
  const paymentTermsDays = dueMatch ? parseInt(dueMatch[1], 10) : 15;

  const discountPctMatch = prompt.match(/(\d+(?:\.\d+)?)\s*%\s*discount|discount\s+of\s+(\d+(?:\.\d+)?)\s*%/i);
  const discountValue = discountPctMatch?.[1] || discountPctMatch?.[2];

  const taxPctMatch = prompt.match(/(\d+(?:\.\d+)?)\s*%\s*(?:vat|tax|gst)/i);
  const taxRate = taxPctMatch?.[1];

  const items: ExtractedInvoicePayload['items'] = [];

  // Pattern: "<qty> <unit> of <desc> at <currency><price> ..."
  const qtyOfRegex =
    /(\d+(?:\.\d+)?)\s+(hours?|hrs?|days?|articles?|units?|pages?|items?|months?)\s+(?:of\s+)?([A-Za-z0-9\s,&/-]{2,80}?)\s+(?:at|@)\s*[$€]?\s*(\d+(?:\.\d+)?)/gi;
  let m: RegExpExecArray | null;
  while ((m = qtyOfRegex.exec(prompt)) !== null) {
    items.push({
      quantity: m[1],
      unit: m[2].toLowerCase(),
      description: m[3].trim(),
      unitPrice: m[4],
    });
  }

  // Pattern: "wrote 5 blog articles at $100 each" / "5 blog articles at $100"
  if (items.length === 0) {
    const simpleQtyRegex =
      /(\d+(?:\.\d+)?)\s+([A-Za-z0-9\s,&/-]{2,80}?)\s+(?:at|@)\s*[$€]?\s*(\d+(?:\.\d+)?)/gi;
    while ((m = simpleQtyRegex.exec(prompt)) !== null) {
      items.push({
        quantity: m[1],
        unit: 'unit',
        description: m[2].trim(),
        unitPrice: m[3],
      });
    }
  }

  // Also check for secondary clauses like "wrote 5 blog articles at $100 each" when first regex matched one item
  const secondaryClauseRegex =
    /(?:and|plus|,)\s*(?:wrote|completed|created|delivered|built)?\s*(\d+(?:\.\d+)?)\s+([A-Za-z0-9\s,&/-]{2,60}?)\s+(?:at|@)\s*[$€]?\s*(\d+(?:\.\d+)?)/gi;
  while ((m = secondaryClauseRegex.exec(prompt)) !== null) {
    const desc = m[2].trim();
    if (!items.some((i) => i.description.toLowerCase() === desc.toLowerCase())) {
      items.push({
        quantity: m[1],
        unit: 'unit',
        description: desc,
        unitPrice: m[3],
      });
    }
  }

  // Flat fee pattern: "<desc> for $500"
  if (items.length === 0) {
    const flatRegex = /([A-Za-z0-9\s,&/-]{3,80}?)\s+for\s+[$€]\s*(\d+(?:\.\d+)?)/i;
    const flatMatch = prompt.match(flatRegex);
    if (flatMatch) {
      items.push({
        quantity: '1',
        unit: 'service',
        description: flatMatch[1].trim(),
        unitPrice: flatMatch[2],
      });
    }
  }

  const missingFields: string[] = [];
  const clarificationQuestions: string[] = [];
  if (!clientName) {
    missingFields.push('clientName');
    clarificationQuestions.push('Which client is this invoice for?');
  }
  if (items.length === 0) {
    missingFields.push('items');
    clarificationQuestions.push(
      'What line items, quantities, and unit prices should be included on this invoice?',
    );
  }

  return {
    clientName,
    currency,
    paymentTermsDays,
    discountType: discountValue ? 'PERCENTAGE' : undefined,
    discountValue,
    taxRate,
    taxLabel: taxRate ? 'Tax' : undefined,
    taxMode: 'EXCLUSIVE',
    items,
    missingFields,
    clarificationQuestions,
    confidenceScore: items.length > 0 && clientName ? 0.92 : 0.55,
  };
}
