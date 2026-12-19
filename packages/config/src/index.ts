export const SUPPORTED_CURRENCIES = ['USD', 'EUR'] as const;
export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export interface CurrencyConfig {
  code: SupportedCurrency;
  symbol: string;
  name: string;
  decimalPlaces: number;
}

export const CURRENCY_CONFIG: Record<SupportedCurrency, CurrencyConfig> = {
  USD: { code: 'USD', symbol: '$', name: 'US Dollar', decimalPlaces: 2 },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', decimalPlaces: 2 },
};

export const SYSTEM_ROLES = ['OWNER', 'ADMIN', 'ACCOUNTANT', 'MEMBER', 'VIEWER'] as const;
export type SystemRole = (typeof SYSTEM_ROLES)[number];

export const PERMISSIONS = {
  ORG_READ: 'org:read',
  ORG_UPDATE: 'org:update',
  ORG_DELETE: 'org:delete',
  TEAM_READ: 'team:read',
  TEAM_INVITE: 'team:invite',
  TEAM_MANAGE: 'team:manage',
  BUSINESS_READ: 'business:read',
  BUSINESS_WRITE: 'business:write',
  CLIENT_READ: 'client:read',
  CLIENT_WRITE: 'client:write',
  INVOICE_READ: 'invoice:read',
  INVOICE_WRITE: 'invoice:write',
  INVOICE_ISSUE: 'invoice:issue',
  INVOICE_VOID: 'invoice:void',
  PAYMENT_READ: 'payment:read',
  PAYMENT_WRITE: 'payment:write',
  AI_GENERATE: 'ai:generate',
  ANALYTICS_READ: 'analytics:read',
  BILLING_READ: 'billing:read',
  BILLING_MANAGE: 'billing:manage',
  AUDIT_READ: 'audit:read',
  API_KEY_MANAGE: 'apikey:manage',
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ROLE_PERMISSIONS_MAP: Record<SystemRole, readonly PermissionCode[]> = {
  OWNER: Object.values(PERMISSIONS),
  ADMIN: Object.values(PERMISSIONS).filter((p) => p !== PERMISSIONS.ORG_DELETE),
  ACCOUNTANT: [
    PERMISSIONS.ORG_READ,
    PERMISSIONS.BUSINESS_READ,
    PERMISSIONS.CLIENT_READ,
    PERMISSIONS.CLIENT_WRITE,
    PERMISSIONS.INVOICE_READ,
    PERMISSIONS.INVOICE_WRITE,
    PERMISSIONS.INVOICE_ISSUE,
    PERMISSIONS.INVOICE_VOID,
    PERMISSIONS.PAYMENT_READ,
    PERMISSIONS.PAYMENT_WRITE,
    PERMISSIONS.AI_GENERATE,
    PERMISSIONS.ANALYTICS_READ,
    PERMISSIONS.BILLING_READ,
    PERMISSIONS.AUDIT_READ,
  ],
  MEMBER: [
    PERMISSIONS.ORG_READ,
    PERMISSIONS.BUSINESS_READ,
    PERMISSIONS.CLIENT_READ,
    PERMISSIONS.CLIENT_WRITE,
    PERMISSIONS.INVOICE_READ,
    PERMISSIONS.INVOICE_WRITE,
    PERMISSIONS.INVOICE_ISSUE,
    PERMISSIONS.PAYMENT_READ,
    PERMISSIONS.AI_GENERATE,
    PERMISSIONS.ANALYTICS_READ,
  ],
  VIEWER: [
    PERMISSIONS.ORG_READ,
    PERMISSIONS.BUSINESS_READ,
    PERMISSIONS.CLIENT_READ,
    PERMISSIONS.INVOICE_READ,
    PERMISSIONS.PAYMENT_READ,
    PERMISSIONS.ANALYTICS_READ,
  ],
};

export const PLAN_TIERS = {
  STARTER: {
    code: 'STARTER',
    name: 'Starter',
    monthlyPriceCents: 0,
    maxInvoicesPerMonth: 5,
    maxBusinessProfiles: 10,
    maxAiGenerationsPerMonth: 20,
    maxTeamMembers: 10,
    advancedTemplates: false,
    advancedAnalytics: false,
    apiAccess: false,
  },
  PROFESSIONAL: {
    code: 'PROFESSIONAL',
    name: 'Professional',
    monthlyPriceCents: 1500,
    maxInvoicesPerMonth: 500,
    maxBusinessProfiles: 10,
    maxAiGenerationsPerMonth: 150,
    maxTeamMembers: 20,
    advancedTemplates: true,
    advancedAnalytics: true,
    apiAccess: false,
  },
  BUSINESS: {
    code: 'BUSINESS',
    name: 'Business',
    monthlyPriceCents: 3900,
    maxInvoicesPerMonth: 5000,
    maxBusinessProfiles: 25,
    maxAiGenerationsPerMonth: 1000,
    maxTeamMembers: 50,
    advancedTemplates: true,
    advancedAnalytics: true,
    apiAccess: false,
  },
  ENTERPRISE: {
    code: 'ENTERPRISE',
    name: 'Enterprise',
    monthlyPriceCents: null,
    maxInvoicesPerMonth: null,
    maxBusinessProfiles: null,
    maxAiGenerationsPerMonth: null,
    maxTeamMembers: null,
    advancedTemplates: true,
    advancedAnalytics: true,
    apiAccess: true,
  },
} as const;
