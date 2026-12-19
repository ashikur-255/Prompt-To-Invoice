# PromptToInvoice — Deployment & Operations Runbook

## 1. Database Migration & Seeding
```bash
pnpm db:generate
pnpm db:migrate:deploy
pnpm db:seed
```
Never run `prisma migrate reset` or `prisma db push --force-reset` in staging or production.

## 2. Database Backup & Restore (PostgreSQL)
- **Backup**:
  ```bash
  pg_dump "$DATABASE_URL" --format=custom --no-owner --file="backup_$(date +%Y%m%d_%H%M%S).dump"
  ```
- **Restore**:
  ```bash
  pg_restore --dbname="$DATABASE_URL" --clean --if-exists backup_YYYYMMDD_HHMMSS.dump
  ```

## 3. Health & Readiness Probes
- **Liveness**: `GET /api/v1/health` (returns HTTP 200 with uptime & DB status)
- **Readiness**: `GET /api/v1/health/ready` (returns HTTP 200 if PostgreSQL responds within 1.5s, HTTP 503 otherwise)

## 4. Graceful Shutdown & Worker Recovery
- `apps/api` calls `app.enableShutdownHooks()` to drain HTTP & Prisma connections on `SIGTERM`/`SIGINT`.
- `apps/worker` configures BullMQ `attempts: 3` with exponential backoff (`2000ms`) and retains failed jobs (`removeOnFail: false`) for dead-letter inspection.
