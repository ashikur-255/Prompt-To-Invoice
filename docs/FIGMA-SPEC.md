# PromptToInvoice — Figma-Ready Design Specification

## 1. Design Tokens
- **Primary Navy**: `#14243A` (Sidebar, primary brand mark, dark headers)
- **Primary Blue**: `#356AE6` (Primary CTAs, active nav, focus rings)
- **Secondary Blue**: `#EAF1FF` (Active badges, secondary buttons, icon containers)
- **Main Background**: `#F7F9FC` (App canvas)
- **Surface**: `#FFFFFF` (Cards, tables, modals, invoice paper)
- **Primary Text**: `#172033`
- **Secondary Text**: `#697586`
- **Border**: `#E4E9F0`
- **Semantic**: Success `#159B69`, Warning `#E8A23A`, Danger `#DC5555`

## 2. Typography
- Font Family: `Inter`
- Numeric alignment: `tabular-nums` for all financial tables, totals, and metrics.

## 3. Application Shell
- **Desktop**: Collapsible 256px left sidebar (`#14243A`), 64px top header (`#FFFFFF`, `1px solid #E4E9F0`) with Organization Switcher, Business Profile Switcher, Notification Center, and User Profile Menu.
- **Mobile**: Slide-over navigation drawer + bottom/top quick actions.

## 4. Primary Screens
1. Auth (Login, Register, Verify Email, Forgot/Reset Password)
2. Dashboard Overview (KPI cards, Recharts revenue & status charts, recent invoices)
3. AI Invoice Generator (Split-screen: Left conversational prompt + clarification chips; Right live deterministic invoice preview + bottom action bar)
4. Invoices List & Detail (Filters, status badges, PDF preview, payment link, audit timeline)
5. Clients & Business Profiles
6. Team, Billing & Subscriptions, Settings, Platform Admin
