import { z } from 'zod';
import { SUPPORTED_CURRENCIES, SYSTEM_ROLES } from '@prompttoinvoice/config';

export const currencySchema = z.enum(SUPPORTED_CURRENCIES);
export const roleSchema = z.enum(SYSTEM_ROLES);
export const decimalStringSchema = z
  .string()
  .regex(/^-?\d+(\.\d{1,4})?$/, 'Must be a valid decimal with up to 4 decimal places');

export const positiveDecimalStringSchema = z
  .string()
  .regex(/^\d+(\.\d{1,4})?$/, 'Must be a non-negative decimal with up to 4 decimal places');

export const registerSchema = z.object({
  email: z.string().email().max(255),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Password must contain an uppercase letter')
    .regex(/[a-z]/, 'Password must contain a lowercase letter')
    .regex(/[0-9]/, 'Password must contain a number'),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  organizationName: z.string().trim().min(2).max(120).optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  totpCode: z.string().length(6).optional(),
});

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens')
    .optional(),
});

export const inviteMemberSchema = z.object({
  email: z.string().email(),
  role: roleSchema,
});

export const createBusinessProfileSchema = z.object({
  legalName: z.string().trim().min(2).max(200),
  displayName: z.string().trim().min(2).max(200),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().trim().max(40).optional(),
  website: z.string().url().optional().or(z.literal('')),
  addressLine1: z.string().trim().max(200).optional(),
  addressLine2: z.string().trim().max(200).optional(),
  city: z.string().trim().max(100).optional(),
  state: z.string().trim().max(100).optional(),
  postalCode: z.string().trim().max(30).optional(),
  country: z.string().trim().min(2).max(2).default('US'),
  taxId: z.string().trim().max(80).optional(),
  vatId: z.string().trim().max(80).optional(),
  defaultCurrency: currencySchema.default('USD'),
  invoicePrefix: z.string().trim().min(1).max(20).default('INV'),
  defaultPaymentTermsDays: z.number().int().min(0).max(365).default(15),
  paymentInstructions: z.string().max(2000).optional(),
});

export const createClientSchema = z.object({
  name: z.string().trim().min(1).max(200),
  companyName: z.string().trim().max(200).optional(),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().trim().max(40).optional(),
  billingAddressLine1: z.string().trim().max(200).optional(),
  billingAddressLine2: z.string().trim().max(200).optional(),
  billingCity: z.string().trim().max(100).optional(),
  billingState: z.string().trim().max(100).optional(),
  billingPostalCode: z.string().trim().max(30).optional(),
  country: z.string().trim().min(2).max(2).default('US'),
  taxId: z.string().trim().max(80).optional(),
  currency: currencySchema.default('USD'),
  paymentTermsDays: z.number().int().min(0).max(365).default(15),
  notes: z.string().max(2000).optional(),
});

export const invoiceLineItemInputSchema = z.object({
  description: z.string().trim().min(1).max(500),
  quantity: positiveDecimalStringSchema,
  unit: z.string().trim().min(1).max(40).default('unit'),
  unitPrice: positiveDecimalStringSchema,
  discountType: z.enum(['PERCENTAGE', 'FIXED']).optional(),
  discountValue: positiveDecimalStringSchema.optional(),
  taxRate: positiveDecimalStringSchema.optional(),
  taxLabel: z.string().trim().max(60).optional(),
});

export const createInvoiceSchema = z.object({
  businessProfileId: z.string().uuid(),
  clientId: z.string().uuid(),
  currency: currencySchema.default('USD'),
  issueDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  dueDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  discountType: z.enum(['PERCENTAGE', 'FIXED']).optional(),
  discountValue: positiveDecimalStringSchema.optional(),
  taxMode: z.enum(['EXCLUSIVE', 'INCLUSIVE']).default('EXCLUSIVE'),
  invoiceTaxRate: positiveDecimalStringSchema.optional(),
  invoiceTaxLabel: z.string().trim().max(60).optional(),
  template: z
    .enum(['MINIMAL', 'PROFESSIONAL', 'MODERN', 'CORPORATE', 'ELEGANT'])
    .default('PROFESSIONAL'),
  paymentInstructions: z.string().max(2000).optional(),
  notes: z.string().max(2000).optional(),
  terms: z.string().max(2000).optional(),
  items: z.array(invoiceLineItemInputSchema).min(1),
});

export const aiGenerateInvoiceSchema = z.object({
  prompt: z.string().trim().min(5).max(4000),
  businessProfileId: z.string().uuid().optional(),
  conversationHistory: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string(),
      }),
    )
    .max(20)
    .optional(),
  currentDraft: z.record(z.string(), z.unknown()).optional(),
});

export const aiExtractedInvoiceSchema = z.object({
  clientName: z.string().optional(),
  clientEmail: z.string().email().optional().or(z.literal('')),
  clientCompany: z.string().optional(),
  currency: currencySchema.default('USD'),
  issueDate: z.string().optional(),
  dueDate: z.string().optional(),
  paymentTermsDays: z.number().int().min(0).max(365).optional(),
  discountType: z.enum(['PERCENTAGE', 'FIXED']).optional(),
  discountValue: positiveDecimalStringSchema.optional(),
  taxRate: positiveDecimalStringSchema.optional(),
  taxLabel: z.string().optional(),
  taxMode: z.enum(['EXCLUSIVE', 'INCLUSIVE']).optional(),
  notes: z.string().optional(),
  terms: z.string().optional(),
  items: z
    .array(
      z.object({
        description: z.string().min(1),
        quantity: positiveDecimalStringSchema,
        unit: z.string().default('unit'),
        unitPrice: positiveDecimalStringSchema,
        discountType: z.enum(['PERCENTAGE', 'FIXED']).optional(),
        discountValue: positiveDecimalStringSchema.optional(),
        taxRate: positiveDecimalStringSchema.optional(),
        taxLabel: z.string().optional(),
      }),
    )
    .default([]),
  missingFields: z.array(z.string()).default([]),
  clarificationQuestions: z.array(z.string()).default([]),
  confidenceScore: z.number().min(0).max(1).default(0.8),
});
