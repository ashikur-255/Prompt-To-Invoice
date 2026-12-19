# PromptToInvoice — Security Architecture

## Controls Implemented
- **Authentication**: `bcryptjs` (12 rounds), HTTP-only `SameSite=Lax` session cookies backed by `UserSession` records (SHA-256 hashed tokens) with instant revocation.
- **MFA**: RFC 6238 TOTP two-factor authentication (`setup`, `enable`, `disable`, login enforcement).
- **Rate Limiting**: `@nestjs/throttler` global guard + tighter limits on `/auth/login`, `/auth/register`, and `/auth/forgot-password`.
- **Multi-Tenant Isolation**: Every tenant-scoped endpoint enforces `AuthGuard` → `TenantGuard` (validates `x-organization-id` against `OrganizationMember`) → `PermissionsGuard` (`@RequirePermissions(...)`).
- **Database Integrity**: Composite foreign keys `[id, organizationId]` on `Invoice` → `BusinessProfile` and `Invoice` → `Client` prevent cross-tenant linking at the PostgreSQL level.
- **Immutable Financial Records**: Issued invoices store `issuedSnapshotJson` and cannot be edited via `PATCH /invoices/:id`.
- **Webhook Security**: Stripe webhook signatures verified via HMAC-SHA256 (`timingSafeEqual`) and deduplicated via `PaymentProviderEvent.externalEventId`.
