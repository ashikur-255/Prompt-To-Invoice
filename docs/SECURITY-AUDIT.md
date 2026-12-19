# PromptToInvoice — Security Audit Report (Post-Remediation)

**Audit Date**: 2026-12-10

## 1. Remediated Findings
- **SEC-001 (Resolved)**: Upgraded `zod` to `^4.6.7` and added `pnpm.overrides` for `deepmerge-ts` (`>=8.0.2`) and `effect` (`>=3.22.6 <4.0.0`). `pnpm audit --prod` now reports **0 known vulnerabilities**.
- **Accessibility Fix**: Added `React.useId()` fallback to `Input`, `Textarea`, and `Select` in `packages/ui` so all form labels are programmatically associated with their controls.
- **Live DB Tenant Isolation & RBAC**: Verified in `apps/api/test/live-workflow.e2e-spec.ts` against real PostgreSQL (`403 Forbidden` for cross-tenant access and `VIEWER` write attempts).

## 2. Remaining Recommendations for Production
- **SEC-002 (Medium)**: Add explicit double-submit CSRF token middleware before production launch.
- **SEC-004 (Low)**: Wire S3 signed URLs for external document downloads once object storage bucket is provisioned.
