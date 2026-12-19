# PromptToInvoice — Deployment Guide

## 1. Local Development
1. Copy `.env.example` to `.env` and fill in secrets.
2. Start PostgreSQL, Redis, and MinIO:
   ```bash
   docker compose up -d
   ```
3. Install dependencies, generate Prisma client, run migrations, and seed plans/roles:
   ```bash
   pnpm install
   pnpm db:generate
   pnpm db:migrate
   pnpm db:seed
   ```
4. Start all apps in dev mode:
   ```bash
   pnpm dev
   ```
   - Web: `http://localhost:5173`
   - API: `http://localhost:4000/api/v1`
   - Swagger Docs: `http://localhost:4000/api/docs`

## 2. Production Containers
Dockerfiles are provided in `infrastructure/docker/`:
- `Dockerfile.api`
- `Dockerfile.web`
- `Dockerfile.worker`

Run `pnpm db:migrate:deploy` before starting new API/Worker containers.
