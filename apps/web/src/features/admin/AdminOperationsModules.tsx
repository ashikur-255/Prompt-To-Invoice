import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Download, AlertCircle, CheckCircle2, ShieldCheck, AlertTriangle } from 'lucide-react';
import { Card, Badge, Button, Input, Skeleton, Textarea } from '@prompttoinvoice/ui';
import {
  useGetAdminAiUsageQuery,
  useGetAdminOverviewQuery,
  useListAdminAuditLogsQuery,
  useGetAdminSecurityQuery,
  useGetAdminIntegrationsQuery,
  useGetPlatformStatusQuery,
  useUpdateAdminSettingsMutation,
  useListAdminOrganizationsQuery,
} from '../../services/endpoints';

export function AdminAiUsagePage() {
  const { data, isLoading } = useGetAdminAiUsageQuery();
  if (isLoading || !data) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <p className="text-xs text-[#68758B]">Total AI Generations</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{data.summary.totalGenerations}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#68758B]">Failed Validations</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#DC5555]">{data.summary.failedGenerations}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#68758B]">Total Tokens (In / Out)</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{data.summary.totalTokens}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#68758B]">Estimated OpenAI Cost (USD)</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#4169F5]">${data.summary.estimatedCostUsd}</p>
        </Card>
      </div>

      <Card className="p-6">
        <h3 className="mb-4 text-sm font-bold text-[#101C35]">Token Consumption by Organization</h3>
        {data.byOrganization?.length ? (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.byOrganization}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF2" />
                <XAxis dataKey="organizationName" tick={{ fontSize: 12, fill: '#68758B' }} />
                <YAxis tick={{ fontSize: 12, fill: '#68758B' }} />
                <Tooltip />
                <Bar dataKey="generations" fill="#4169F5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="text-sm text-[#68758B]">No AI usage recorded yet.</p>
        )}
      </Card>
    </div>
  );
}

export function AdminAnalyticsPage() {
  const { data, isLoading } = useGetAdminOverviewQuery({ days: 30 });
  if (isLoading || !data) return <Skeleton className="h-64 w-full" />;

  const exportSummary = () => {
    const csv = [
      'Metric,Value',
      `MRR_USD,${data.mrrUsd}`,
      `ARR_USD,${data.arrUsd}`,
      `Organizations,${data.totalOrganizations}`,
      `Users,${data.totalUsers}`,
      `ActiveSubscriptions,${data.activeSubscriptions}`,
      `CustomerPaymentVolumeUSD,${data.customerPaymentVolumeUsd}`,
      `CustomerPaymentVolumeEUR,${data.customerPaymentVolumeEur}`,
      `AICostUSD,${data.aiTotalCostUsd}`,
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'platform-analytics-summary.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <p className="text-xs text-[#68758B]">Platform-wide SaaS metrics with separated USD and EUR customer volumes.</p>
        <Button size="sm" variant="outline" onClick={exportSummary}>
          <Download className="h-3.5 w-3.5" /> Export Report CSV
        </Button>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs text-[#68758B]">SaaS MRR / ARR (USD)</p>
          <p className="mt-1 text-xl font-bold tabular-nums">${data.mrrUsd} / ${data.arrUsd}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#68758B]">Customer Volume (USD)</p>
          <p className="mt-1 text-xl font-bold tabular-nums">${data.customerPaymentVolumeUsd}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#68758B]">Customer Volume (EUR)</p>
          <p className="mt-1 text-xl font-bold tabular-nums">€{data.customerPaymentVolumeEur}</p>
        </Card>
      </div>
    </div>
  );
}

export function AdminSupportPage() {
  const [search, setSearch] = useState('');
  const { data } = useListAdminOrganizationsQuery({ search: search || undefined });
  const orgs = data?.items ?? [];

  return (
    <div className="space-y-6">
      <Card className="border-[#F7DFB5] bg-[#FFF8EB] p-5 flex items-start gap-3">
        <AlertCircle className="h-5 w-5 text-[#E8A23A] shrink-0 mt-0.5" />
        <div className="text-xs text-[#17243B] space-y-1">
          <p className="font-bold">Support Ticketing Schema Not Provisioned (BLOCKED)</p>
          <p className="text-[#68758B]">
            A dedicated <code>SupportTicket</code> and time-limited impersonation grant table is not yet in <code>prisma/schema.prisma</code>. Fake conversations are disabled. You can inspect basic organization metadata below without bypassing tenant isolation.
          </p>
        </div>
      </Card>

      <Card className="p-5 space-y-4">
        <Input
          label="Lookup Customer Organization Metadata"
          placeholder="Search organization name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="divide-y divide-[#E5EAF2] text-sm">
          {orgs.slice(0, 10).map((o: any) => (
            <div key={o.id} className="flex justify-between py-2.5">
              <div>
                <p className="font-semibold text-[#101C35]">{o.name}</p>
                <p className="text-xs text-[#68758B]">Owner: {o.members?.[0]?.user?.email || '—'}</p>
              </div>
              <Badge variant={o.suspendedAt ? 'danger' : 'info'}>
                {o.subscriptions?.[0]?.plan?.name || 'Starter'}
              </Badge>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export function AdminAuditLogsPage() {
  const [search, setSearch] = useState('');
  const { data: logs = [], isLoading } = useListAdminAuditLogsQuery({ search: search || undefined });

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <Input
          placeholder="Filter audit logs by action or resource type..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </Card>
      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-6"><Skeleton className="h-48 w-full" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-left text-xs uppercase text-[#68758B]">
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Resource</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Organization</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAF2]">
                {logs.map((l: any) => (
                  <tr key={l.id}>
                    <td className="px-4 py-3 text-xs text-[#68758B]">{new Date(l.createdAt).toLocaleString()}</td>
                    <td className="px-4 py-3 font-semibold text-[#101C35]">{l.action}</td>
                    <td className="px-4 py-3 text-xs text-[#68758B]">{l.resourceType}</td>
                    <td className="px-4 py-3 text-xs text-[#68758B]">{l.user?.email || 'System'}</td>
                    <td className="px-4 py-3 text-xs text-[#68758B]">{l.organization?.name || 'Platform'}</td>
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

export function AdminSecurityPage() {
  const { data, isLoading } = useGetAdminSecurityQuery();
  if (isLoading || !data) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <h3 className="mb-4 text-sm font-bold text-[#101C35] flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#16A36A]" />
          Platform Administrator Accounts
        </h3>
        <div className="divide-y divide-[#E5EAF2] text-sm">
          {data.admins.map((a: any) => (
            <div key={a.id} className="flex items-center justify-between py-2.5">
              <div>
                <p className="font-semibold">{a.firstName} {a.lastName}</p>
                <p className="text-xs text-[#68758B]">{a.email}</p>
              </div>
              <Badge variant={a.mfaEnabled ? 'success' : 'warning'}>
                {a.mfaEnabled ? 'MFA Enabled' : 'MFA Recommended'}
              </Badge>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-6">
        <h3 className="mb-4 text-sm font-bold text-[#101C35]">Recent Security & Auth Events</h3>
        <div className="divide-y divide-[#E5EAF2] text-xs">
          {data.securityEvents.map((ev: any) => (
            <div key={ev.id} className="flex justify-between py-2">
              <span className="font-semibold">{ev.action}</span>
              <span className="text-[#68758B]">{new Date(ev.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export function AdminIntegrationsPage() {
  const { data, isLoading } = useGetAdminIntegrationsQuery();
  if (isLoading || !data) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {data.integrations.map((int: any) => (
        <Card key={int.key} className="p-5 flex items-center justify-between">
          <div>
            <p className="font-semibold text-[#101C35]">{int.name}</p>
            <p className="text-xs text-[#68758B]">{int.configured ? 'Env Configured' : 'Not Configured'}</p>
          </div>
          <Badge variant={int.status === 'VERIFIED' ? 'success' : int.status === 'CONFIGURED' || int.status === 'CONFIGURED_UNVERIFIED' ? 'warning' : 'neutral'}>
            {int.status}
          </Badge>
        </Card>
      ))}
    </div>
  );
}

export function AdminSystemHealthPage() {
  const { data, isLoading } = useGetAdminIntegrationsQuery();
  if (isLoading || !data) return <Skeleton className="h-48 w-full" />;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs text-[#68758B]">API Server</p>
          <p className="mt-1 text-lg font-bold text-[#16A36A] flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" /> {data.api.status} ({data.api.uptimeSeconds}s)
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#68758B]">Node Runtime</p>
          <p className="mt-1 text-lg font-bold">{data.api.nodeVersion}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#68758B]">Queue Monitoring</p>
          <p className="mt-1 text-sm font-semibold text-[#68758B]">BullMQ Worker (6 queues)</p>
        </Card>
      </div>
    </div>
  );
}

export function AdminSettingsPage() {
  const { data: currentStatus, isLoading: isFetching } = useGetPlatformStatusQuery();
  const [updateSettings, { isLoading }] = useUpdateAdminSettingsMutation();
  const [platformName, setPlatformName] = useState('PromptToInvoice');
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState(
    'Scheduled maintenance is currently in progress. Please save your work; some features may be temporarily unavailable.',
  );
  const [saved, setSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!currentStatus) return;
    setPlatformName(currentStatus.platformName || 'PromptToInvoice');
    setMaintenanceMode(Boolean(currentStatus.maintenanceMode));
    if (currentStatus.maintenanceMessage) {
      setMaintenanceMessage(currentStatus.maintenanceMessage);
    }
  }, [currentStatus]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    setErrorMsg(null);
    try {
      await updateSettings({
        platformName: platformName.trim() || 'PromptToInvoice',
        maintenanceMode,
        maintenanceMessage: maintenanceMessage.trim(),
      }).unwrap();
      setSaved(true);
    } catch (err: any) {
      setErrorMsg(err?.data?.error?.message || 'Failed to save platform settings.');
    }
  };

  if (isFetching) return <Skeleton className="h-64 max-w-2xl" />;

  return (
    <div className="max-w-2xl space-y-5">
      <Card className="p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-[#E5EAF2] pb-4">
          <div>
            <h3 className="text-base font-bold text-[#101C35]">Global Platform Settings</h3>
            <p className="mt-0.5 text-xs text-[#68758B]">
              Persisted in PostgreSQL and audited on every change. Super Admin always retains access.
            </p>
          </div>
          <Badge variant={maintenanceMode ? 'warning' : 'success'}>
            {maintenanceMode ? 'MAINTENANCE ACTIVE' : 'LIVE'}
          </Badge>
        </div>

        {saved && (
          <div className="rounded-lg border border-[#BBEFD9] bg-[#ECFDF5] p-3 text-xs font-medium text-[#159B69]">
            {maintenanceMode
              ? 'Saved! Maintenance Mode Notice is now LIVE across all customer dashboards.'
              : 'Saved! Maintenance Mode Notice is OFF and settings are recorded in the audit log.'}
          </div>
        )}

        {errorMsg && (
          <div className="rounded-lg border border-[#F7C6C6] bg-[#FEF2F2] p-3 text-xs text-[#DC5555]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-5">
          <Input
            label="Platform Name"
            value={platformName}
            onChange={(e) => setPlatformName(e.target.value)}
            required
          />

          <div
            className={`rounded-xl border p-4 transition-colors ${
              maintenanceMode
                ? 'border-amber-300 bg-amber-50/70'
                : 'border-[#E5EAF2] bg-[#F7F9FD]'
            }`}
          >
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={maintenanceMode}
                onChange={(e) => {
                  setMaintenanceMode(e.target.checked);
                  setSaved(false);
                }}
                className="mt-1 h-4 w-4 rounded border-[#CBD5E1] text-[#4169F5] focus:ring-[#4169F5]"
              />
              <div>
                <p className="text-sm font-semibold text-[#101C35]">
                  Enable Maintenance Mode Notice
                </p>
                <p className="mt-0.5 text-xs text-[#68758B]">
                  When enabled, a prominent amber maintenance banner immediately appears at the top
                  of every customer (Client Admin) dashboard. Customers are informed without losing
                  their active data, and Super Admin keeps full control to turn it off anytime.
                </p>
              </div>
            </label>
          </div>

          <Textarea
            label="Maintenance Banner Message"
            rows={3}
            value={maintenanceMessage}
            onChange={(e) => setMaintenanceMessage(e.target.value)}
            placeholder="Describe the maintenance window or expected downtime..."
          />

          {maintenanceMode && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#68758B]">
                Live Customer Banner Preview
              </p>
              <div className="flex items-center gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  <strong>{platformName || 'PromptToInvoice'} Maintenance:</strong>{' '}
                  {maintenanceMessage}
                </span>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-[#E5EAF2] pt-4">
            <span className="text-[11px] text-[#68758B]">
              {currentStatus?.updatedAt
                ? `Last updated: ${new Date(currentStatus.updatedAt).toLocaleString()}`
                : 'Using default platform settings'}
            </span>
            <Button type="submit" loading={isLoading}>
              Save & Audit Settings
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
