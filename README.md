# PromptToInvoice

**AI-Powered Invoicing for the Modern Small Business.**  
Create professional invoices just by describing your work.

## Tech Stack
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS 4, Redux Toolkit, RTK Query, React Router, Recharts, Lucide React
- **Backend**: NestJS, PostgreSQL, Prisma ORM, Swagger/OpenAPI, Zod, BullMQ, Redis
- **Financial Engine**: Deterministic `decimal.js` calculation engine (`packages/invoice-engine`)
- **AI**: OpenAI Structured Outputs (with development fallback extractor when `OPENAI_API_KEY` is unset)
- **Payments**: Stripe Billing & Customer Payment Links with verified idempotent webhooks

## Quick Start
```bash
cp .env.example .env
docker compose up -d
pnpm install
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev
```

## Verification Commands
```bash
pnpm build
pnpm typecheck
pnpm test
```
