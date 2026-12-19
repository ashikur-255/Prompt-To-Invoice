# Architecture Decisions Record (ADR)

## ADR-001: Modular Monolith in a pnpm + Turborepo Monorepo
- **Decision**: Use a pnpm workspace managed by Turborepo with three applications (`apps/web`, `apps/api`, `apps/worker`) and five shared packages (`packages/shared-types`, `packages/validation`, `packages/invoice-engine`, `packages/ui`, `packages/config`).
- **Rationale**: Enforces strict domain boundaries and shared TypeScript contracts while avoiding premature microservice operational overhead. Individual modules in `apps/api/src/modules/*` can be extracted later if needed.

## ADR-002: Deterministic Financial Calculation Engine (`decimal.js`)
- **Decision**: Implement all financial arithmetic in `packages/invoice-engine` using `decimal.js` with explicit currency precision (2 decimals for USD/EUR) and `ROUND_HALF_UP` rounding. Never use native JavaScript floating-point arithmetic for authoritative totals, and never let the AI compute totals.
- **Rationale**: Prevents floating-point rounding drift and ensures identical calculations between backend persistence (`NUMERIC(19, 4)`) and frontend live previews.

## ADR-003: PostgreSQL + Prisma ORM with Strict Tenant Isolation
- **Decision**: Use PostgreSQL with UUID primary keys, `DECIMAL(19, 4)` for monetary amounts, `DECIMAL(10, 4)` for quantities/rates, and `organizationId` foreign keys on all tenant-owned tables. Enforce tenant membership and RBAC permissions in NestJS guards on every request.
- **Rationale**: Guarantees referential integrity, ACID transactions for invoice numbering/issuance/payments, and defense-in-depth against cross-tenant data access.

## ADR-004: Authentication & Session Security
- **Decision**: Use Argon2id (or bcrypt) password hashing, HTTP-only `SameSite=Lax` secure session cookies backed by `UserSession` records in PostgreSQL (allowing immediate revocation), plus CSRF protection for state-changing requests and TOTP MFA support.
- **Rationale**: Real server-side session management supports multi-device session listing, instant revocation, and secure enterprise compliance.

## ADR-005: External Service Adapters (OpenAI, Stripe, Resend, S3)
- **Decision**: Encapsulate OpenAI, Stripe, Resend, and S3 behind clean provider interfaces with production implementations and clearly labeled development/sandbox fallback adapters when API keys are not configured in `.env`.
- **Rationale**: Allows full end-to-end development and automated testing without hardcoded credentials, while seamlessly switching to live providers when environment variables are supplied.

## ADR-006: Package Manager Bootstrapping on Windows
- **Decision**: `pnpm` is not globally on PATH in the current Windows environment, while `node v22.23.4`, `npm 10.9.9`, and `corepack 0.36.0` are installed. We will enable/use `pnpm` via Corepack (`corepack enable` / `corepack pnpm`) or install `pnpm` locally/globally as needed, keeping `pnpm-workspace.yaml` as the canonical workspace definition.
