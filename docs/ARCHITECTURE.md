# PromptToInvoice — Architecture Documentation

## System Overview
PromptToInvoice is a multi-tenant AI-powered SaaS invoicing platform structured as a **modular monolith** in a `pnpm` + `Turborepo` workspace.

### Applications
1. **`apps/web`**: React 19 + TypeScript + Vite + Tailwind CSS 4 + Redux Toolkit + RTK Query + Recharts.
2. **`apps/api`**: NestJS REST API (`/api/v1`) with Swagger/OpenAPI (`/api/docs`), Prisma ORM, RBAC guards, rate limiting, and deterministic calculation integration.
3. **`apps/worker`**: BullMQ background worker connected to Redis for PDF generation, email delivery, payment reconciliation, reminders, recurring invoices, and subscription sync.

### Shared Packages
- `@prompttoinvoice/config`: Currencies, plans, system roles, and permission codes.
- `@prompttoinvoice/shared-types`: Shared TypeScript interfaces and API response contracts.
- `@prompttoinvoice/validation`: Shared Zod schemas.
- `@prompttoinvoice/invoice-engine`: Deterministic `decimal.js` financial calculation engine (`ROUND_HALF_UP`, 2-decimal USD/EUR precision).
- `@prompttoinvoice/ui`: Reusable accessible React UI primitives.
