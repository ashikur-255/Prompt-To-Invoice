# PromptToInvoice — Super Admin Control Center Architecture

## 1. Security & Access Separation
- **Separate Auth Entry**: `/admin/login` (`AdminLoginPage.tsx`) authenticates via `POST /api/v1/auth/login` and enforces `user.isPlatformAdmin === true`.
- **Backend Enforcement**: All `/api/v1/admin/*` endpoints are protected by `AuthGuard` → `PlatformAdminGuard`. Suspended users (`User.suspendedAt`) and suspended organizations (`Organization.suspendedAt`) are blocked in `AuthGuard` and `TenantGuard`.
- **Financial Domain Separation**: SaaS subscription billing (`Subscription`, `Plan`, `BillingEvent` via `/admin/platform-payments`) is strictly separated from customer invoice payments (`Payment`, `PaymentAllocation` via `/admin/invoice-payments`) and never combined into MRR/ARR.

## 2. Backend Modules (`apps/api/src/modules/admin/`)
- `AdminService` + `AdminController` exposing:
  - `GET /api/v1/admin/overview`
  - `GET /api/v1/admin/organizations`, `GET /api/v1/admin/organizations/:id`, `POST /api/v1/admin/organizations/:id/suspend`, `POST /api/v1/admin/organizations/:id/reactivate`
  - `GET /api/v1/admin/users`, `POST /api/v1/admin/users/:id/suspend`, `POST /api/v1/admin/users/:id/reactivate`, `DELETE /api/v1/admin/users/:id/sessions`
  - `GET /api/v1/admin/subscriptions`, `POST /api/v1/admin/subscriptions/:id/approve`, `POST /api/v1/admin/subscriptions/:id/revoke`
  - `GET /api/v1/admin/plans`, `PATCH /api/v1/admin/plans/:id`
  - `GET /api/v1/admin/platform-payments`, `GET /api/v1/admin/payments`
  - `GET /api/v1/admin/ai-usage`, `GET /api/v1/admin/security`, `GET /api/v1/admin/integrations`, `GET /api/v1/admin/audit-logs`, `POST /api/v1/admin/settings`
