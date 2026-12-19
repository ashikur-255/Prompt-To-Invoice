import type { PermissionCode, SupportedCurrency, SystemRole } from '@prompttoinvoice/config';

export type InvoiceStatus =
  | 'DRAFT'
  | 'ISSUED'
  | 'PARTIALLY_PAID'
  | 'PAID'
  | 'OVERDUE'
  | 'VOID';

export type PaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID' | 'REFUNDED';

export type DiscountType = 'PERCENTAGE' | 'FIXED';

export type TaxPricingMode = 'EXCLUSIVE' | 'INCLUSIVE';

export type InvoiceTemplateType =
  | 'MINIMAL'
  | 'PROFESSIONAL'
  | 'MODERN'
  | 'CORPORATE'
  | 'ELEGANT';

export type SubscriptionStatus =
  | 'ACTIVE'
  | 'TRIALING'
  | 'PAST_DUE'
  | 'CANCELED'
  | 'INCOMPLETE';

export interface ApiResponse<T> {
  success: true;
  data: T;
  meta?: PaginationMeta;
  timestamp: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
  timestamp: string;
  path: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  emailVerified: boolean;
  mfaEnabled: boolean;
  isPlatformAdmin: boolean;
  avatarUrl?: string | null;
}

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
  role: SystemRole;
  permissions: PermissionCode[];
}

export interface AIExtractedLineItem {
  description: string;
  quantity: string;
  unit: string;
  unitPrice: string;
  discountType?: DiscountType;
  discountValue?: string;
  taxRate?: string;
  taxLabel?: string;
}

export interface AIExtractedInvoice {
  clientName?: string;
  clientEmail?: string;
  clientCompany?: string;
  currency: SupportedCurrency;
  issueDate?: string;
  dueDate?: string;
  paymentTermsDays?: number;
  discountType?: DiscountType;
  discountValue?: string;
  taxRate?: string;
  taxLabel?: string;
  taxMode?: TaxPricingMode;
  notes?: string;
  terms?: string;
  items: AIExtractedLineItem[];
  missingFields: string[];
  clarificationQuestions: string[];
  confidenceScore: number;
}
