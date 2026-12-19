# PromptToInvoice — Super Admin User Guide

## 1. Signing In
- Navigate to `/admin/login` and sign in with a Platform Admin account.
- Clicking **Sign out** revokes the session and redirects to the Home page (`/`).

## 2. Managing Subscriptions & Approvals
- Open **Overview** (`/admin`) or **Subscriptions** (`/admin/subscriptions`) to view pending paid plan requests (`PENDING APPROVAL`).
- Click **Approve & Allow Access** to confirm payment receipt and unlock the organization's plan quotas.
- Click **Downgrade to Starter** (with a required reason) to revoke paid plan access.

## 3. Organizations, Users & Audit Logs
- Use **Organizations** (`/admin/organizations`) to inspect tenant usage, billing, and members, or suspend/reactivate organizations with a required audit reason.
- Use **Users** (`/admin/users`) to revoke user sessions or suspend compromised accounts.
- Use **Integrations** (`/admin/integrations`) and **System Health** (`/admin/system-health`) to verify database, Redis, and external provider configuration status.
