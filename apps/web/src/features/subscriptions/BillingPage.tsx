import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Check, Clock, ShieldCheck, Sparkles, X, Lock, RefreshCw } from 'lucide-react';
import { Card, Button, Badge } from '@prompttoinvoice/ui';
import { PLAN_TIERS } from '@prompttoinvoice/config';
import type { RootState } from '../../app/store/store';
import {
  useGetCurrentPlanQuery,
  useRequestPlanMutation,
  useGetSubscriptionHistoryQuery,
  useListPlansQuery,
} from '../../services/endpoints';
import {
  CheckoutPaymentPanel,
  type CheckoutSubmission,
} from '../../components/shared/CheckoutPaymentPanel';

export function BillingPage() {
  const user = useSelector((s: RootState) => s.auth.user);
  const organizations = useSelector((s: RootState) => s.auth.organizations);
  const activeOrganizationId = useSelector((s: RootState) => s.auth.activeOrganizationId);
  const hasOrg = Boolean(activeOrganizationId || organizations.length > 0);
  const { data: current } = useGetCurrentPlanQuery(undefined, { skip: !hasOrg });
  const { data: livePlans } = useListPlansQuery();
  const { data: history = [] } = useGetSubscriptionHistoryQuery(undefined, { skip: !hasOrg });
  const [requestPlan, { isLoading }] = useRequestPlanMutation();

  const [selectedPlan, setSelectedPlan] = useState<{
    code: string;
    name: string;
    price: string;
    features: string[];
  } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const fallbackPlans = [
    {
      code: PLAN_TIERS.STARTER.code,
      name: 'Starter',
      price: 'Free',
      features: ['Up to 5 invoices/month', '10 business profiles', '20 AI generations/month', 'Up to 10 team members'],
    },
    {
      code: PLAN_TIERS.PROFESSIONAL.code,
      name: 'Professional',
      price: '$15/mo',
      features: ['Up to 500 invoices/month', '10 business profiles', '150 AI generations/month', 'Up to 20 team members'],
    },
    {
      code: PLAN_TIERS.BUSINESS.code,
      name: 'Business',
      price: '$39/mo',
      features: ['Up to 5,000 invoices/month', '25 business profiles', '1,000 AI generations/month', 'Up to 50 team members'],
    },
    {
      code: PLAN_TIERS.ENTERPRISE.code,
      name: 'Enterprise',
      price: 'Custom',
      features: ['Unlimited invoices & profiles', 'API access & SSO readiness', 'Dedicated onboarding & SLA'],
    },
  ];

  const plans =
    livePlans && livePlans.length > 0
      ? livePlans.map((p: any) => {
          const fm: Record<string, number | boolean | null> = {};
          for (const f of p.features ?? []) {
            fm[f.featureKey] = f.limitValue !== null ? f.limitValue : f.booleanValue;
          }
          return {
            code: p.code,
            name: p.name,
            price:
              p.monthlyPriceCents === null
                ? 'Custom'
                : p.monthlyPriceCents === 0
                  ? 'Free'
                  : `$${(p.monthlyPriceCents / 100).toFixed(p.monthlyPriceCents % 100 === 0 ? 0 : 2)}/mo`,
            features: [
              fm.max_invoices_per_month != null
                ? `Up to ${Number(fm.max_invoices_per_month).toLocaleString()} invoices/month`
                : 'Unlimited invoices',
              fm.max_business_profiles != null
                ? `${fm.max_business_profiles} business profile${fm.max_business_profiles === 1 ? '' : 's'}`
                : 'Unlimited business profiles',
              fm.max_ai_generations_per_month != null
                ? `${Number(fm.max_ai_generations_per_month).toLocaleString()} AI generations/month`
                : 'Custom AI quota',
              fm.max_team_members != null
                ? `Up to ${fm.max_team_members} team member${fm.max_team_members === 1 ? '' : 's'}`
                : 'Unlimited team members',
            ],
          };
        })
      : fallbackPlans;

  const handlePlanSelect = async (p: (typeof plans)[number]) => {
    setNotice(null);
    if (p.code === 'STARTER') {
      await requestPlan({ planCode: p.code }).unwrap();
      setNotice('Switched to Starter (Free) plan.');
      return;
    }
    setSelectedPlan(p);
  };

  const handleCheckoutSubmit = async (payment: CheckoutSubmission) => {
    if (!selectedPlan) return;
    if (!hasOrg) {
      throw new Error(
        'No active organization selected. Please sign in as a Client Admin (e.g. admin@prompttoinvoice.com) to subscribe.',
      );
    }
    const res = await requestPlan({
      planCode: selectedPlan.code,
      ...payment,
    }).unwrap();

    if (res?.checkoutUrl) {
      window.location.href = res.checkoutUrl;
      return;
    }

    setNotice(
      `Payment authorized for ${selectedPlan.name} (${selectedPlan.price}). Sent to Super Admin for final permission activation.`,
    );
    setSelectedPlan(null);
  };

  const usageMeters = [
    {
      label: 'Invoices This Month',
      used: current?.usage?.invoicesThisMonth ?? 0,
      limit: current?.features?.max_invoices_per_month,
    },
    {
      label: 'Business Profiles',
      used: current?.usage?.businessProfiles ?? 0,
      limit: current?.features?.max_business_profiles,
    },
    {
      label: 'AI Generations This Month',
      used: current?.usage?.aiGenerationsThisMonth ?? 0,
      limit: current?.features?.max_ai_generations_per_month,
    },
    {
      label: 'Team Members',
      used: current?.usage?.teamMembers ?? 0,
      limit: current?.features?.max_team_members,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#14243A]">Plans, Usage & Billing</h1>
          <p className="text-sm text-[#697586]">
            Active Plan: <strong>{current?.planName ?? 'Starter'}</strong>
          </p>
        </div>
        {current?.pendingPlanName && (
          <Badge variant="warning">
            <Clock className="mr-1 h-3 w-3" />
            Pending Super Admin Approval: {current.pendingPlanName}
          </Badge>
        )}
      </div>

      {notice && (
        <div className="rounded-lg border border-[#BBEFD9] bg-[#ECFDF5] p-3 text-sm text-[#159B69]">
          {notice}
        </div>
      )}

      {!hasOrg && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">No customer organization active on this account</p>
          <p className="mt-1 text-xs text-amber-800">
            You are signed in as <strong>{user?.email}</strong> without an organization. To test
            subscription checkout, sign in as <strong>Client Admin</strong> (
            <code>admin@prompttoinvoice.com</code>) at <code>/login</code>.
          </p>
        </div>
      )}

      {/* Live Feature Usage Counting */}
      <Card className="p-6">
        <h2 className="mb-4 text-sm font-semibold text-[#14243A]">
          Current Plan Feature Usage & Quotas
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {usageMeters.map((m) => {
            const pct =
              typeof m.limit === 'number' && m.limit > 0
                ? Math.min(100, Math.round((m.used / m.limit) * 100))
                : 0;
            return (
              <div key={m.label} className="rounded-lg border border-[#E4E9F0] bg-[#F7F9FC] p-3.5">
                <p className="text-xs font-medium text-[#697586]">{m.label}</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-[#14243A]">
                  {m.used} / {m.limit ?? '∞'}
                </p>
                {typeof m.limit === 'number' && (
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E4E9F0]">
                    <div
                      className={`h-full rounded-full ${pct >= 90 ? 'bg-[#DC5555]' : 'bg-[#356AE6]'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {/* Plan Selection */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        {plans.map((p) => {
          const isCurrent = current?.planCode === p.code && current?.status === 'ACTIVE';
          return (
            <Card
              key={p.code}
              className={`p-6 flex flex-col justify-between ${isCurrent ? 'ring-2 ring-[#356AE6]' : ''}`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-[#14243A]">{p.name}</h3>
                  {isCurrent && <Badge variant="info">Active</Badge>}
                </div>
                <p className="mt-2 text-2xl font-bold text-[#172033]">{p.price}</p>
                <ul className="mt-4 space-y-2 text-xs text-[#697586]">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-[#159B69]" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Button
                className="mt-6 w-full"
                variant={isCurrent ? 'outline' : 'primary'}
                disabled={isCurrent}
                loading={isLoading}
                onClick={() => handlePlanSelect(p)}
              >
                {isCurrent ? 'Active Plan' : `Select ${p.name}`}
              </Button>
            </Card>
          );
        })}
      </div>

      {/* Subscription Payment History */}
      <Card className="p-6">
        <h2 className="mb-4 text-base font-semibold text-[#14243A]">
          Subscription Payment & Billing History
        </h2>
        {history.length === 0 ? (
          <p className="text-sm text-[#697586]">No subscription billing events recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E4E9F0] bg-[#F7F9FC] text-left text-xs uppercase text-[#697586]">
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Plan</th>
                  <th className="px-4 py-2.5">Method</th>
                  <th className="px-4 py-2.5">Event</th>
                  <th className="px-4 py-2.5">Reference</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E9F0]">
                {history.map((ev: any) => {
                  const amountCents =
                    ev.payload?.amountCents ?? ev.subscription?.plan?.monthlyPriceCents ?? 0;
                  return (
                    <tr key={ev.id}>
                      <td className="px-4 py-2.5 text-[#697586]">
                        {new Date(ev.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-[#172033]">
                        {ev.payload?.planName || ev.subscription?.plan?.name}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-[#697586]">
                        {ev.payload?.cardLast4
                          ? `${ev.payload.cardBrand || 'Card'} •••• ${ev.payload.cardLast4}`
                          : ev.payload?.paymentMethod || '—'}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge
                          variant={
                            ev.eventType.includes('APPROVED') || ev.eventType.includes('FREE')
                              ? 'success'
                              : ev.eventType.includes('REVOKED')
                                ? 'danger'
                                : 'warning'
                          }
                        >
                          {ev.eventType}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-[#697586]">
                        {ev.payload?.paymentReference || '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                        ${(Number(amountCents) / 100).toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Premium Full-Bleed Split-Panel Checkout Modal */}
      {selectedPlan && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1426]/65 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Secure Subscription Checkout"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedPlan(null);
          }}
        >
          <div className="relative grid w-full max-w-4xl max-h-[92vh] overflow-y-auto overflow-x-hidden rounded-2xl border border-white/10 bg-white shadow-2xl md:grid-cols-12">
            {/* Left: Executive Dark Navy Order Summary */}
            <div className="relative flex flex-col justify-between bg-[#101C35] p-6 text-white sm:p-8 md:col-span-5">
              <div>
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4169F5] shadow-sm">
                    <Sparkles className="h-4 w-4 text-white" />
                  </div>
                  <div>
                    <p className="text-sm font-bold leading-none tracking-tight">PromptToInvoice</p>
                    <p className="mt-0.5 text-[11px] text-white/60">Enterprise Subscription Billing</p>
                  </div>
                </div>

                <div className="mt-7">
                  <span className="inline-flex items-center rounded-full border border-[#4169F5]/40 bg-[#4169F5]/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#9BB4FF]">
                    {selectedPlan.name} Plan
                  </span>
                  <div className="mt-3 flex items-baseline gap-1.5">
                    <span className="text-4xl font-extrabold tracking-tight tabular-nums">
                      {selectedPlan.price.replace('/mo', '')}
                    </span>
                    {selectedPlan.price.includes('/mo') && (
                      <span className="text-sm font-medium text-white/60">/ month</span>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs text-white/65">
                    Billed monthly in USD · Cancel or change plans anytime.
                  </p>
                </div>

                <div className="mt-6 space-y-2.5 border-t border-white/10 pt-5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
                    Included with {selectedPlan.name}
                  </p>
                  <ul className="space-y-2.5 text-sm text-white/85">
                    {selectedPlan.features.map((f) => (
                      <li key={f} className="flex items-center gap-2.5">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#16A36A]/20 text-[#34D399]">
                          <Check className="h-3 w-3" />
                        </span>
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-7 space-y-3 border-t border-white/10 pt-5">
                <div className="flex items-center justify-between text-xs text-white/65">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{selectedPlan.price}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-white/65">
                  <span>Platform approval fee</span>
                  <span className="tabular-nums">$0.00</span>
                </div>
                <div className="flex items-center justify-between border-t border-white/10 pt-3 text-base font-bold">
                  <span>Total due today</span>
                  <span className="tabular-nums text-white">{selectedPlan.price}</span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 pt-2 text-[11px] text-white/60">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#34D399]" />
                    <span>Verified approval</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <RefreshCw className="h-3.5 w-3.5 shrink-0 text-[#9BB4FF]" />
                    <span>Cancel anytime</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Payment Form */}
            <div className="flex flex-col justify-between bg-white p-6 sm:p-8 md:col-span-7">
              <div>
                <div className="mb-5 flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold text-[#101C35]">Complete your payment</h2>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#68758B]">
                      <Lock className="h-3 w-3 text-[#16A36A]" />
                      Secure checkout · Permissions activate upon Super Admin verification
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPlan(null)}
                    className="rounded-lg p-1.5 text-[#68758B] hover:bg-[#F4F6FB] hover:text-[#101C35] transition-colors cursor-pointer"
                    aria-label="Close modal"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <CheckoutPaymentPanel
                  amountLabel={selectedPlan.price}
                  defaultEmail={user?.email ?? ''}
                  submitLabel={`Authorize ${selectedPlan.price} & Subscribe`}
                  loading={isLoading}
                  onCancel={() => setSelectedPlan(null)}
                  onSubmit={handleCheckoutSubmit}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
