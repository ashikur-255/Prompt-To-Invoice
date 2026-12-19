# PromptToInvoice — Remaining Tasks for Production

1. **Provision External Credentials**: Add `OPENAI_API_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `RESEND_API_KEY`, `S3_*`, and `GOOGLE_CLIENT_ID` in staging/production `.env`.
2. **Docker / Container Deployment**: Start Docker on staging/production host and deploy `Dockerfile.api`, `Dockerfile.web`, and `Dockerfile.worker`.
3. **Worker Job Processors**: Wire concrete BullMQ handlers in `apps/worker` to S3 upload and Resend retry queues.
4. **CSRF & Monitoring**: Add explicit CSRF token middleware and configure `SENTRY_DSN` + automated PostgreSQL backups.
