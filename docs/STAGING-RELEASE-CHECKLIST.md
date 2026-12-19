# PromptToInvoice — Staging Release Checklist

**Target Environment**: Staging  
**Release Status**: **READY FOR STAGING**

## 1. Environment & Infrastructure
- [x] Separate staging environment template created (`.env.staging.example`)
- [x] `.gitignore` excludes `.env`, `.env.local`, `.env.staging`, `.env.production`
- [x] PostgreSQL schema validated (`prisma validate`) and initial migration (`20261210104109_init`) applied & seeded
- [x] Redis Cloud connectivity verified (`PING` → `PONG`)
- [x] Health (`/api/v1/health`) and readiness (`/api/v1/health/ready`) endpoints implemented and verified
- [x] Graceful shutdown hooks (`app.enableShutdownHooks()`) enabled in NestJS

## 2. Build, Security & Quality Gates
- [x] `pnpm audit --prod`: 0 known vulnerabilities
- [x] `pnpm -r lint`: Passed across all 8 packages/apps
- [x] `pnpm -r typecheck`: Passed across all 8 packages/apps
- [x] `pnpm -r build`: Passed across all 8 packages/apps
- [x] Frontend bundle secret scan (`apps/web/dist/assets`): 0 leaked secrets
- [x] Unit, RTL, Supertest E2E, Live PostgreSQL E2E, and Playwright Chromium E2E suites all passing

## 3. Staging Deployment Steps
1. Copy `.env.staging.example` to `.env.staging` and populate staging secrets (`SESSION_SECRET`, `JWT_SECRET`, `CSRF_SECRET`, `ENCRYPTION_KEY`) and sandbox provider keys.
2. Run `pnpm db:migrate:deploy` and `pnpm db:seed`.
3. Build and start `Dockerfile.api`, `Dockerfile.web`, and `Dockerfile.worker`.
4. Verify `/api/v1/health/ready` returns HTTP 200 `{ ready: true, database: "connected" }`.
