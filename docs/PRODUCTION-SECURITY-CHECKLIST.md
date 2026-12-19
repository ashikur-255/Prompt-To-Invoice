# PromptToInvoice — Production Security Checklist

| Control | Status | Verification Evidence |
|---|---|---|
| Password Hashing (`bcryptjs` 12 rounds) | **PASS** | Verified in `AuthService` & live DB registration/login E2E |
| Session Security (SHA-256 hashed tokens, HTTP-only `SameSite=Lax` cookies, revocation) | **PASS** | Verified in `AuthGuard` & `AuthController` |
| CSRF Origin Protection | **PASS** | `CsrfOriginMiddleware` blocks cross-origin cookie mutations (403 verified in `live-workflow.e2e-spec.ts`) |
| Multi-Tenant Isolation | **PASS** | `TenantGuard` + composite FKs `[id, organizationId]`; cross-tenant 403 verified |
| RBAC & Admin Guard | **PASS** | `PermissionsGuard` (VIEWER write -> 403) & `PlatformAdminGuard` (non-admin -> 403) verified |
| Rate Limiting & Security Headers | **PASS** | `@nestjs/throttler` + `helmet` active |
| Webhook Signature Verification | **PASS** | Stripe HMAC-SHA256 `timingSafeEqual` + `PaymentProviderEvent` deduplication verified |
| Dependency Vulnerabilities | **PASS** | `pnpm audit --prod` returned **0 vulnerabilities** |
| Frontend Bundle Secret Scan | **PASS** | `apps/web/dist/assets` scanned: **0 leaked secrets** |
| S3 Signed URLs & Live Sentry | **PENDING** | Required before Production go-live |
