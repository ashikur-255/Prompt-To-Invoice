import { useState } from 'react';
import { Download, Eye, Ban, CheckCircle2, Trash2, Edit2 } from 'lucide-react';
import { Card, Badge, Button, Input, Modal, Skeleton } from '@prompttoinvoice/ui';
import { formatCurrency } from '@prompttoinvoice/invoice-engine';
import type { SupportedCurrency } from '@prompttoinvoice/config';
import {
  useListAdminOrganizationsQuery,
  useGetAdminOrganizationDetailQuery,
  useSuspendAdminOrganizationMutation,
  useReactivateAdminOrganizationMutation,
  useListAdminUsersQuery,
  useSuspendAdminUserMutation,
  useReactivateAdminUserMutation,
  useRevokeAdminUserSessionsMutation,
  useListAdminSubscriptionsQuery,
  useApproveAdminSubscriptionMutation,
  useRevokeAdminSubscriptionMutation,
  useListAdminPlansQuery,
  useUpdateAdminPlanMutation,
  useListAdminPlatformPaymentsQuery,
  useListAdminPaymentsQuery,
} from '../../services/endpoints';

export function AdminOrganizationsPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<{ id: string; name: string } | null>(null);
  const [reason, setReason] = useState('');

  const { data, isLoading } = useListAdminOrganizationsQuery({
    search: search || undefined,
    status: status || undefined,
  });
  const { data: detail } = useGetAdminOrganizationDetailQuery(detailId!, { skip: !detailId });
  const [suspendOrg, { isLoading: isSuspending }] = useSuspendAdminOrganizationMutation();
  const [reactivateOrg] = useReactivateAdminOrganizationMutation();

  const orgs = data?.items ?? [];

  const handleSuspend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspendTarget || !reason.trim()) return;
    await suspendOrg({ id: suspendTarget.id, reason: reason.trim() }).unwrap();
    setSuspendTarget(null);
    setReason('');
  };

  return (
    <div className="space-y-6">
      <Card className="p-4 flex flex-col gap-3 sm:flex-row">
        <div className="flex-1">
          <Input
            placeholder="Search organizations by name or slug..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="h-10 rounded-lg border border-[#E5EAF2] bg-white px-3 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
      </Card>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-6"><Skeleton className="h-48 w-full" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-left text-xs uppercase text-[#68758B]">
                  <th className="px-4 py-3">Organization</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Members</th>
                  <th className="px-4 py-3">Invoices</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAF2]">
                {orgs.map((o: any) => {
                  const owner = o.members?.[0]?.user;
                  const sub = o.subscriptions?.[0];
                  return (
                    <tr key={o.id} className="hover:bg-[#F6F8FC]">
                      <td className="px-4 py-3 font-semibold text-[#101C35]">{o.name}</td>
                      <td className="px-4 py-3 text-xs text-[#68758B]">{owner?.email || '—'}</td>
                      <td className="px-4 py-3">
                        <Badge variant="info">{sub?.plan?.name || 'Starter'}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={o.suspendedAt ? 'danger' : 'success'}>
                          {o.suspendedAt ? 'SUSPENDED' : 'ACTIVE'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 tabular-nums">{o._count?.members ?? 0}</td>
                      <td className="px-4 py-3 tabular-nums">{o._count?.invoices ?? 0}</td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <Button size="sm" variant="outline" onClick={() => setDetailId(o.id)}>
                          <Eye className="h-3.5 w-3.5" /> View
                        </Button>
                        {o.suspendedAt ? (
                          <Button size="sm" variant="secondary" onClick={() => reactivateOrg(o.id)}>
                            Reactivate
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => setSuspendTarget({ id: o.id, name: o.name })}
                          >
                            Suspend
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={Boolean(detailId)} onClose={() => setDetailId(null)} maxWidth="2xl" title="Organization Details">
        {detail ? (
          <div className="space-y-4 text-sm">
            <div>
              <h3 className="font-bold text-[#101C35]">{detail.name}</h3>
              <p className="text-xs text-[#68758B]">Slug: {detail.slug}</p>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg bg-[#F6F8FC] p-3">
                <p className="text-xs text-[#68758B]">Invoices</p>
                <p className="font-bold">{detail._count?.invoices ?? 0}</p>
              </div>
              <div className="rounded-lg bg-[#F6F8FC] p-3">
                <p className="text-xs text-[#68758B]">Clients</p>
                <p className="font-bold">{detail._count?.clients ?? 0}</p>
              </div>
              <div className="rounded-lg bg-[#F6F8FC] p-3">
                <p className="text-xs text-[#68758B]">AI Cost</p>
                <p className="font-bold">${detail.aiUsage?.estimatedCostUsd ?? '0'}</p>
              </div>
            </div>
            <div>
              <p className="font-semibold text-xs uppercase text-[#68758B] mb-2">Members</p>
              {detail.members?.map((m: any) => (
                <div key={m.id} className="flex justify-between py-1 text-xs">
                  <span>{m.user?.email}</span>
                  <Badge variant="neutral">{m.role?.name}</Badge>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <Skeleton className="h-32 w-full" />
        )}
      </Modal>

      <Modal
        open={Boolean(suspendTarget)}
        onClose={() => setSuspendTarget(null)}
        title={`Suspend ${suspendTarget?.name ?? ''}`}
      >
        <form onSubmit={handleSuspend} className="space-y-4">
          <p className="text-xs text-[#68758B]">
            Suspending an organization blocks all member API access until reactivated. This action is audited.
          </p>
          <Input
            label="Suspension Reason"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Billing delinquency or policy violation"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setSuspendTarget(null)}>Cancel</Button>
            <Button type="submit" variant="danger" loading={isSuspending}>Confirm Suspension</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function AdminUsersPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [suspendTarget, setSuspendTarget] = useState<{ id: string; email: string } | null>(null);
  const [reason, setReason] = useState('');

  const { data, isLoading } = useListAdminUsersQuery({
    search: search || undefined,
    status: status || undefined,
  });
  const [suspendUser, { isLoading: isSuspending }] = useSuspendAdminUserMutation();
  const [reactivateUser] = useReactivateAdminUserMutation();
  const [revokeSessions] = useRevokeAdminUserSessionsMutation();

  const users = data?.items ?? [];

  const handleSuspend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspendTarget || !reason.trim()) return;
    await suspendUser({ id: suspendTarget.id, reason: reason.trim() }).unwrap();
    setSuspendTarget(null);
    setReason('');
  };

  return (
    <div className="space-y-6">
      <Card className="p-4 flex flex-col gap-3 sm:flex-row">
        <div className="flex-1">
          <Input
            placeholder="Search users by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="h-10 rounded-lg border border-[#E5EAF2] bg-white px-3 text-sm"
        >
          <option value="">All Accounts</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
      </Card>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-6"><Skeleton className="h-48 w-full" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-left text-xs uppercase text-[#68758B]">
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Verified</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Memberships</th>
                  <th className="px-4 py-3">Sessions</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAF2]">
                {users.map((u: any) => (
                  <tr key={u.id} className="hover:bg-[#F6F8FC]">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#101C35]">{u.firstName} {u.lastName}</p>
                      <p className="text-xs text-[#68758B]">{u.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={u.emailVerified ? 'success' : 'warning'}>
                        {u.emailVerified ? 'Verified' : 'Unverified'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={u.suspendedAt ? 'danger' : 'success'}>
                        {u.suspendedAt ? 'SUSPENDED' : 'ACTIVE'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#68758B]">
                      {u.memberships?.length ? u.memberships.map((m: any) => `${m.organization.name} (${m.role.name})`).join(', ') : 'Platform Admin'}
                    </td>
                    <td className="px-4 py-3 tabular-nums">{u._count?.sessions ?? 0}</td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <Button size="sm" variant="outline" onClick={() => revokeSessions(u.id)}>
                        <Trash2 className="h-3.5 w-3.5" /> Revoke Sessions
                      </Button>
                      {!u.isPlatformAdmin && (
                        u.suspendedAt ? (
                          <Button size="sm" variant="secondary" onClick={() => reactivateUser(u.id)}>
                            Reactivate
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => setSuspendTarget({ id: u.id, email: u.email })}
                          >
                            Suspend
                          </Button>
                        )
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(suspendTarget)}
        onClose={() => setSuspendTarget(null)}
        title={`Suspend ${suspendTarget?.email ?? ''}`}
      >
        <form onSubmit={handleSuspend} className="space-y-4">
          <Input
            label="Reason for Account Suspension"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setSuspendTarget(null)}>Cancel</Button>
            <Button type="submit" variant="danger" loading={isSuspending}>Suspend Account</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function AdminSubscriptionsPage() {
  const { data: subs = [], isLoading } = useListAdminSubscriptionsQuery();
  const [approveSub, { isLoading: isApproving }] = useApproveAdminSubscriptionMutation();
  const [revokeSub, { isLoading: isRevoking }] = useRevokeAdminSubscriptionMutation();
  const [revokeTarget, setRevokeTarget] = useState<{ id: string; org: string } | null>(null);
  const [reason, setReason] = useState('');

  const handleRevoke = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revokeTarget) return;
    await revokeSub({ id: revokeTarget.id, reason }).unwrap();
    setRevokeTarget(null);
    setReason('');
  };

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-6"><Skeleton className="h-48 w-full" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-left text-xs uppercase text-[#68758B]">
                  <th className="px-4 py-3">Organization</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Period End</th>
                  <th className="px-4 py-3">Payment Ref</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAF2]">
                {subs.map((s: any) => {
                  const isPending = s.status === 'INCOMPLETE' || s.status === 'PAST_DUE';
                  const ev = s.billingEvents?.[0];
                  return (
                    <tr key={s.id} className="hover:bg-[#F6F8FC]">
                      <td className="px-4 py-3 font-semibold text-[#101C35]">{s.organization?.name}</td>
                      <td className="px-4 py-3">{s.plan?.name}</td>
                      <td className="px-4 py-3 tabular-nums">
                        {s.plan?.monthlyPriceCents ? `$${(s.plan.monthlyPriceCents / 100).toFixed(2)}/mo` : 'Free'}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={s.status === 'ACTIVE' ? 'success' : isPending ? 'warning' : 'danger'}>
                          {isPending ? 'PENDING APPROVAL' : s.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#68758B]">
                        {new Date(s.currentPeriodEnd).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#68758B]">
                        {ev?.payload?.paymentReference || ev?.eventType || '—'}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        {isPending && (
                          <Button size="sm" loading={isApproving} onClick={() => approveSub(s.id)}>
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve & Allow Access
                          </Button>
                        )}
                        {s.status === 'ACTIVE' && s.plan?.code !== 'STARTER' && (
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => setRevokeTarget({ id: s.id, org: s.organization?.name })}
                          >
                            <Ban className="h-3.5 w-3.5" /> Downgrade to Starter
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        title={`Downgrade ${revokeTarget?.org ?? ''} to Starter`}
      >
        <form onSubmit={handleRevoke} className="space-y-4">
          <Input
            label="Reason for Downgrade / Cancellation"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Payment failed or customer requested cancellation"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setRevokeTarget(null)}>Cancel</Button>
            <Button type="submit" variant="danger" loading={isRevoking}>Confirm Downgrade</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

const PLAN_LIMIT_FIELDS = [
  { key: 'max_invoices_per_month', label: 'Max Invoices / Month' },
  { key: 'max_business_profiles', label: 'Max Business Profiles' },
  { key: 'max_ai_generations_per_month', label: 'Max AI Generations / Month' },
  { key: 'max_team_members', label: 'Max Team Members' },
] as const;

export function AdminPlansPage() {
  const { data: plans = [], isLoading } = useListAdminPlansQuery();
  const [updatePlan, { isLoading: isSaving }] = useUpdateAdminPlanMutation();
  const [editing, setEditing] = useState<any>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [priceDollars, setPriceDollars] = useState('');
  const [limits, setLimits] = useState<Record<string, string>>({});
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const openEdit = (p: any) => {
    setEditing(p);
    setName(p.name ?? '');
    setDescription(p.description ?? '');
    setPriceDollars(p.monthlyPriceCents !== null ? String(p.monthlyPriceCents / 100) : '');
    const initialLimits: Record<string, string> = {};
    for (const field of PLAN_LIMIT_FIELDS) {
      const existing = p.features?.find((f: any) => f.featureKey === field.key);
      initialLimits[field.key] = existing?.limitValue !== null && existing?.limitValue !== undefined ? String(existing.limitValue) : '';
    }
    setLimits(initialLimits);
    setSaveNotice(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const features = PLAN_LIMIT_FIELDS
      .filter((field) => limits[field.key] !== undefined && limits[field.key].trim() !== '')
      .map((field) => ({
        featureKey: field.key,
        limitValue: Math.max(0, Math.floor(Number(limits[field.key]))),
      }));
    await updatePlan({
      id: editing.id,
      name,
      description,
      monthlyPriceCents: priceDollars.trim() !== '' ? Math.round(Number(priceDollars) * 100) : null,
      features,
    }).unwrap();
    setSaveNotice(`Saved "${name}" — changes are now live on the Home Page and all Client Admin Billing pages.`);
    setEditing(null);
  };

  if (isLoading) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="space-y-6">
      {saveNotice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {saveNotice}
        </div>
      )}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        {plans.map((p: any) => (
          <Card key={p.id} className="p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-[#101C35]">{p.name}</h3>
                <Badge variant={p.isActive ? 'success' : 'neutral'}>{p.isActive ? 'Active' : 'Archived'}</Badge>
              </div>
              {p.description && <p className="mt-1 text-xs text-[#68758B]">{p.description}</p>}
              <p className="mt-2 text-2xl font-bold tabular-nums">
                {p.monthlyPriceCents !== null ? `$${(p.monthlyPriceCents / 100).toFixed(2)}/mo` : 'Custom'}
              </p>
              <p className="mt-1 text-xs text-[#68758B]">{p._count?.subscriptions ?? 0} subscriptions</p>
              <ul className="mt-4 space-y-1.5 text-xs text-[#68758B]">
                {p.features?.map((f: any) => (
                  <li key={f.id}>
                    {f.featureKey}: <strong>{f.limitValue !== null ? f.limitValue : String(f.booleanValue)}</strong>
                  </li>
                ))}
              </ul>
            </div>
            <Button variant="outline" size="sm" className="mt-5" onClick={() => openEdit(p)}>
              <Edit2 className="h-3.5 w-3.5" /> Edit Plan
            </Button>
          </Card>
        ))}
      </div>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={`Edit Plan: ${editing?.code ?? ''}`}>
        <form onSubmit={handleSave} className="space-y-4">
          <Input label="Plan Name" required value={name} onChange={(e) => setName(e.target.value)} />
          <Input label="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
          <Input
            label="Monthly Price (USD, leave blank for Custom)"
            type="number"
            min="0"
            step="0.01"
            value={priceDollars}
            onChange={(e) => setPriceDollars(e.target.value)}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {PLAN_LIMIT_FIELDS.map((field) => (
              <Input
                key={field.key}
                label={field.label}
                type="number"
                min="0"
                step="1"
                placeholder="Unlimited if blank"
                value={limits[field.key] ?? ''}
                onChange={(e) => setLimits((prev) => ({ ...prev, [field.key]: e.target.value }))}
              />
            ))}
          </div>
          <p className="text-xs text-[#68758B]">
            Updates apply immediately to the public Home Page pricing section and every Client Admin&apos;s Billing page.
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="submit" loading={isSaving}>Save Plan Changes</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function AdminPlatformPaymentsPage() {
  const { data: events = [], isLoading } = useListAdminPlatformPaymentsQuery();

  const exportCsv = () => {
    const header = 'Date,Organization,Plan,Event,Method,Reference,AmountUSD';
    const rows = events.map((e: any) => {
      const amt = ((e.payload?.amountCents ?? e.subscription?.plan?.monthlyPriceCents ?? 0) / 100).toFixed(2);
      return [
        new Date(e.createdAt).toISOString(),
        `"${e.subscription?.organization?.name || ''}"`,
        `"${e.subscription?.plan?.name || ''}"`,
        e.eventType,
        e.payload?.paymentMethod || '',
        e.payload?.paymentReference || '',
        amt,
      ].join(',');
    });
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'platform-subscription-payments.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-xs text-[#68758B]">Exclusively PromptToInvoice SaaS subscription billing events.</p>
        <Button size="sm" variant="outline" onClick={exportCsv}>
          <Download className="h-3.5 w-3.5" /> Export CSV
        </Button>
      </div>
      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-6"><Skeleton className="h-48 w-full" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-left text-xs uppercase text-[#68758B]">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Organization</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Status / Event</th>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAF2]">
                {events.map((ev: any) => {
                  const amt = ((ev.payload?.amountCents ?? ev.subscription?.plan?.monthlyPriceCents ?? 0) / 100).toFixed(2);
                  return (
                    <tr key={ev.id}>
                      <td className="px-4 py-3 text-xs text-[#68758B]">{new Date(ev.createdAt).toLocaleString()}</td>
                      <td className="px-4 py-3 font-medium">{ev.subscription?.organization?.name}</td>
                      <td className="px-4 py-3">{ev.subscription?.plan?.name}</td>
                      <td className="px-4 py-3 text-xs text-[#68758B]">
                        {ev.payload?.cardLast4 ? `${ev.payload.cardBrand || 'Card'} •••• ${ev.payload.cardLast4}` : ev.payload?.paymentMethod || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={ev.eventType.includes('APPROVED') ? 'success' : ev.eventType.includes('REVOKED') ? 'danger' : 'warning'}>
                          {ev.eventType}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#68758B]">{ev.payload?.paymentReference || '—'}</td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">${amt}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

export function AdminInvoicePaymentsPage() {
  const { data: payments = [], isLoading } = useListAdminPaymentsQuery();

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-[#D4E0FF] bg-[#EEF3FF] p-3 text-xs text-[#4169F5]">
        <strong>Tenant Funds Separation:</strong> These payments are collected by customer organizations from their own clients and are NOT counted as PromptToInvoice SaaS revenue.
      </div>
      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-6"><Skeleton className="h-48 w-full" /></div>
        ) : payments.length === 0 ? (
          <p className="p-8 text-center text-sm text-[#68758B]">No customer invoice payments recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-left text-xs uppercase text-[#68758B]">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Organization</th>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Invoice #</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAF2]">
                {payments.map((p: any) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 text-xs text-[#68758B]">{new Date(p.paidAt).toLocaleDateString()}</td>
                    <td className="px-4 py-3 font-medium">{p.organization?.name}</td>
                    <td className="px-4 py-3">{p.client?.name}</td>
                    <td className="px-4 py-3 text-[#4169F5]">{p.allocations?.[0]?.invoice?.invoiceNumber || '—'}</td>
                    <td className="px-4 py-3 text-xs text-[#68758B]">{p.method}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {formatCurrency(p.amount, p.currency as SupportedCurrency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
