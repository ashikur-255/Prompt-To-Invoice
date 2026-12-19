import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  DollarSign,
  Building2,
  Users,
  CreditCard,
  Clock,
  Sparkles,
  Receipt,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import { Card, Badge, Button, Skeleton } from '@prompttoinvoice/ui';
import {
  useGetAdminOverviewQuery,
  useListAdminSubscriptionsQuery,
  useApproveAdminSubscriptionMutation,
} from '../../services/endpoints';

export function AdminOverviewPage() {
  const [days, setDays] = useState(30);
  const { data, isLoading } = useGetAdminOverviewQuery({ days });
  const { data: subs = [] } = useListAdminSubscriptionsQuery();
  const [approveSub, { isLoading: isApproving }] = useApproveAdminSubscriptionMutation();
  const [notice, setNotice] = useState<string | null>(null);

  if (isLoading || !data) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  const pendingSubs = subs.filter(
    (s: any) => s.status === 'INCOMPLETE' || s.status === 'PAST_DUE',
  );

  const kpis = [
    { label: 'Monthly Recurring Revenue (MRR)', value: `$${data.mrrUsd}`, icon: DollarSign },
    { label: 'Annual Recurring Revenue (ARR)', value: `$${data.arrUsd}`, icon: DollarSign },
    { label: 'Total Organizations', value: data.totalOrganizations, icon: Building2 },
    { label: 'Total Registered Users', value: data.totalUsers, icon: Users },
    { label: 'Active Subscriptions', value: data.activeSubscriptions, icon: CreditCard },
    { label: 'Pending / Failed Payments', value: data.pendingApprovals, icon: AlertTriangle },
    {
      label: `Customer Invoice Volume (${days}d)`,
      value: `$${data.customerPaymentVolumeUsd} · €${data.customerPaymentVolumeEur}`,
      icon: Receipt,
    },
    { label: `AI Usage Cost (${days}d)`, value: `$${data.aiTotalCostUsd}`, icon: Sparkles },
  ];

  const handleQuickApprove = async (id: string, orgName: string) => {
    await approveSub(id).unwrap();
    setNotice(`Approved payment and activated subscription for ${orgName}.`);
  };

  return (
    <div className="space-y-6">
      {/* Header & Date Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#101C35]">Platform Executive Overview</h2>
          <p className="text-xs text-[#68758B]">
            SaaS subscription metrics are tracked separately from customer invoice payment volume.
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-[#E5EAF2] bg-white p-1">
          {[
            { label: '7d', val: 7 },
            { label: '30d', val: 30 },
            { label: '90d', val: 90 },
            { label: '12m', val: 365 },
          ].map((opt) => (
            <button
              key={opt.val}
              type="button"
              onClick={() => setDays(opt.val)}
              className={`rounded-md px-3 py-1 text-xs font-semibold cursor-pointer ${
                days === opt.val ? 'bg-[#4169F5] text-white' : 'text-[#68758B] hover:text-[#17243B]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-[#BBEFD9] bg-[#ECFDF5] p-3 text-sm text-[#16A36A]">
          {notice}
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label} className="p-5">
            <div className="flex items-center justify-between text-xs font-medium text-[#68758B]">
              <span>{k.label}</span>
              <k.icon className="h-4 w-4 text-[#4169F5]" />
            </div>
            <p className="mt-2 text-xl font-bold tabular-nums text-[#101C35]">{k.value}</p>
          </Card>
        ))}
      </div>

      {/* Pending Approvals Action Panel */}
      {pendingSubs.length > 0 && (
        <Card className="border-[#F7DFB5] bg-[#FFFDF7] p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-[#101C35]">
              <Clock className="h-4 w-4 text-[#E8A23A]" />
              Pending Subscription Payment Approvals ({pendingSubs.length})
            </div>
            <Link to="/admin/subscriptions" className="text-xs font-semibold text-[#4169F5] hover:underline">
              Manage all
            </Link>
          </div>
          <div className="divide-y divide-[#E5EAF2]">
            {pendingSubs.slice(0, 5).map((s: any) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
                <div>
                  <span className="font-semibold text-[#101C35]">{s.organization?.name}</span>
                  <span className="ml-2 text-xs text-[#68758B]">
                    requested <strong>{s.plan?.name}</strong> (Ref:{' '}
                    {s.billingEvents?.[0]?.payload?.paymentReference || 'Manual'})
                  </span>
                </div>
                <Button
                  size="sm"
                  loading={isApproving}
                  onClick={() => handleQuickApprove(s.id, s.organization?.name)}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approve & Grant Access
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Charts & Distribution */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-6">
          <h3 className="mb-4 text-sm font-bold text-[#101C35]">Subscription Distribution by Plan</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.planDistribution ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF2" />
                <XAxis dataKey="code" tick={{ fontSize: 12, fill: '#68758B' }} />
                <YAxis tick={{ fontSize: 12, fill: '#68758B' }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#4169F5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6 lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#101C35]">Recent Organizations</h3>
            <Link
              to="/admin/organizations"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#4169F5] hover:underline"
            >
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="divide-y divide-[#E5EAF2] text-sm">
            {(data.recentOrganizations ?? []).map((o: any) => (
              <div key={o.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-medium text-[#17243B]">{o.name}</p>
                  <p className="text-xs text-[#68758B]">
                    {o._count?.members ?? 0} members · {o._count?.invoices ?? 0} invoices
                  </p>
                </div>
                <Badge variant="info">{o.subscriptions?.[0]?.plan?.name ?? 'Starter'}</Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Recent Platform Activity */}
      <Card className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#101C35]">Recent Platform Activity</h3>
          <Link to="/admin/audit-logs" className="text-xs font-semibold text-[#4169F5] hover:underline">
            Full audit log
          </Link>
        </div>
        <div className="divide-y divide-[#E5EAF2] text-sm">
          {(data.recentActivity ?? []).map((a: any) => (
            <div key={a.id} className="flex items-center justify-between py-2.5">
              <div>
                <span className="font-semibold text-[#17243B]">{a.action}</span>
                <span className="ml-2 text-xs text-[#68758B]">
                  {a.resourceType} · {a.user?.email || 'System'}
                </span>
              </div>
              <span className="text-xs text-[#68758B]">
                {new Date(a.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
