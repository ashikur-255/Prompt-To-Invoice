# PromptToInvoice — External Integrations Matrix

**Last Verified**: 2026-12-10

| Integration | Architecture Status | Live Sandbox Test Status | Required Env Vars | Fallback Behavior |
|---|---|---|---|---|
| **OpenAI API** | Implemented (`AiService` + Zod validation + token/cost tracking) | **BLOCKED** (no `OPENAI_API_KEY`) | `OPENAI_API_KEY`, `OPENAI_MODEL`, `AI_PROMPT_VERSION` | Uses deterministic regex/NLP `extractInvoiceWithDevFallback` in dev/staging when unset |
| **Stripe Billing (SaaS)** | Implemented (Plans, `EntitlementsService`, `change-plan`, webhook endpoint) | **BLOCKED** (no `STRIPE_SECRET_KEY`) | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_PRICE_PRO_MONTHLY`, `STRIPE_PRICE_BUSINESS_MONTHLY` | Local plan switching + HMAC webhook verification tested |
| **Stripe Connect / Customer Payments** | Implemented (Payment links, allocations, `PaymentProviderEvent` idempotency) | **BLOCKED** (no `STRIPE_SECRET_KEY`) | `STRIPE_SECRET_KEY`, `STRIPE_CONNECT_WEBHOOK_SECRET` | Manual payment recording & HMAC webhook signature verification tested |
| **Resend (Transactional Email)** | Implemented (`EmailService` + `EmailLog` persistence) | **BLOCKED** (no `RESEND_API_KEY`) | `RESEND_API_KEY`, `EMAIL_FROM` | Logs email dispatch to console & records `DEV_MOCK_LOGGER` in `EmailLog` |
| **S3-Compatible Storage** | Configured in `.env.example` & `docker-compose.yml` (MinIO) | **BLOCKED** (no live S3 bucket) | `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_FORCE_PATH_STYLE` | Generates PDFs on-demand via `pdf-lib` & stores metadata in `Document` table |
| **Google OAuth** | Env & schema (`User.googleId`) prepared | **BLOCKED** (no `GOOGLE_CLIENT_ID`) | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` | Email/password + TOTP MFA active |
