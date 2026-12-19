# PromptToInvoice — Implementation Roadmap

## Phase 0: Project Inspection & Planning
- [x] Inspect workspace (`c:\Projects\prompt-to-invoice`) and runtime environment
- [x] Initialize Git repository and base `.gitignore`
- [x] Document architecture decisions (`docs/ARCHITECTURE-DECISIONS.md`)
- [x] Document project status (`docs/PROJECT-STATUS.md`)
- [x] Define implementation roadmap (`docs/IMPLEMENTATION-ROADMAP.md`)

## Phase 1: Foundation
- [ ] Configure pnpm workspace (`pnpm-workspace.yaml`), root `package.json`, `turbo.json`, `tsconfig.base.json`
- [ ] Configure ESLint, Prettier, and TypeScript strict mode
- [ ] Create `.env.example` and `docker-compose.yml` (PostgreSQL 16 + Redis 7 + MinIO S3-compatible storage)
- [ ] Scaffold `packages/config` (env validation & typed config)
- [ ] Scaffold `packages/shared-types` (domain DTOs, enums, API contracts)
- [ ] Scaffold `packages/validation` (Zod schemas shared across web, api, worker)
- [ ] Scaffold `packages/invoice-engine` (deterministic decimal financial calculation engine)
- [ ] Scaffold `packages/ui` (design tokens & core accessible UI primitives)
- [ ] Scaffold `prisma/schema.prisma` (complete normalized multi-tenant schema)
- [ ] Scaffold `apps/api` (NestJS, Swagger/OpenAPI, Prisma service, health endpoint, global filters/interceptors)
- [ ] Scaffold `apps/web` (React 19, Vite, Tailwind CSS 4, Redux Toolkit + RTK Query, React Router)
- [ ] Scaffold `apps/worker` (BullMQ worker with Redis connection & health check)
- [ ] Create GitHub Actions CI workflow (`.github/workflows/ci.yml`)
- [ ] Verify TypeScript build, lint, and unit tests pass

## Phase 2: Authentication & Organizations
- [ ] User registration, login, email verification, password reset
- [ ] Cookie-based HTTP-only session + JWT/refresh or session-token architecture with CSRF protection
- [ ] Google OAuth2 integration & MFA (TOTP) support
- [ ] Login rate limiting & session revocation
- [ ] Organization creation, switching, settings, member invitations
- [ ] RBAC (Owner, Admin, Accountant, Member, Viewer) + permission guards
- [ ] Tenant isolation enforcement & automated cross-tenant security tests

## Phase 3: Business Profiles & Clients
- [ ] Business profile CRUD, branding/logo upload, numbering sequences, tax defaults
- [ ] Client CRUD, archive, search, filters, contacts, addresses, outstanding balance view
- [ ] Client profile page & CSV/JSON export

## Phase 4: Financial & Invoice Engine
- [ ] Deterministic `packages/invoice-engine` using `decimal.js` (line items, percentage/fixed discounts, line & invoice taxes, inclusive/exclusive pricing, currency precision, partial payments, credit notes)
- [ ] Extensive unit tests for `packages/invoice-engine`
- [ ] Invoice CRUD, draft lifecycle, atomic numbering sequence, issuance (immutable snapshot + audit event)
- [ ] Credit notes, voiding, duplication

## Phase 5: AI Invoice Generation
- [ ] OpenAI Structured Outputs integration (`apps/api/src/modules/ai`) with mock/fallback adapter when key is absent
- [ ] Prompt versioning, Zod schema validation, missing-field detection, clarification questions
- [ ] Token usage & cost tracking per organization (`AIGeneration`, `AIUsageRecord`)
- [ ] Split-screen conversational AI invoice builder + live deterministic preview in `apps/web`

## Phase 6: PDF & Communication
- [ ] 5 professional invoice templates (Minimal, Professional, Modern, Corporate, Elegant)
- [ ] PDF rendering service & background job (`apps/worker`)
- [ ] S3-compatible document storage & signed URLs
- [ ] Transactional email adapter (Resend + dev/mock logger), delivery logs, payment reminders

## Phase 7: Payment Infrastructure
- [ ] Customer invoice payment links (Stripe Connect / Checkout architecture + sandbox/mock adapter)
- [ ] Full & partial payments, payment allocation, refunds
- [ ] Verified idempotent webhook processing (`PaymentProviderEvent`, `WebhookEvent`)

## Phase 8: SaaS Monetization
- [ ] Plans (Starter, Professional, Business, Enterprise) & seeded `PlanFeature` entitlements
- [ ] Stripe Billing checkout, billing portal, upgrade/downgrade, cancellation, failed payment handling
- [ ] Backend entitlement guards & usage metering (`UsageRecord`)

## Phase 9: Dashboard, Recurring Invoices & Enterprise Features
- [ ] Real-data financial analytics dashboard (Recharts, currency-grouped, date & business profile filters)
- [ ] Recurring invoice rules & BullMQ scheduled job with duplicate prevention
- [ ] Platform Admin dashboard (MRR, AI costs, user/org management, audit & system logs)
- [ ] Settings pages (Profile, Org, Business Profiles, Taxes, Team, Billing, API Keys, Security)

## Phase 10: Production Readiness
- [ ] Security audit, rate limiting, headers, cross-tenant integration tests
- [ ] Playwright E2E test suite covering Workflows A–G
- [ ] Production Dockerfiles, deployment guides, ERD, API & security documentation
