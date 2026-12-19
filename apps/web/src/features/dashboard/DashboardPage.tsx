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
import { Sparkles, DollarSign, Clock, CheckCircle2, AlertTriangle, Plus } from 'lucide-react';
import { Card, Button, Badge, Skeleton, EmptyState } from '@prompttoinvoice/ui';
import { formatCurrency } from '@prompttoinvoice/invoice-engine';
import { useGetDashboardQuery } from '../../services/endpoints';

export function DashboardPage() {
  const [currency, setCurrency] = useState<'USD' | 'EUR'>('USD');
  const { data, isLoading } = useGetDashboardQuery({ currency });

  const metrics = data?.metrics;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#14243A]">Financial Overview</h1>
          <p className="text-sm text-[#697586]">
            Real-time invoicing and collection metrics grouped by currency ({currency})
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="inline-flex rounded-lg border border-[#E4E9F0] bg-white p-1">
            {(['USD', 'EUR'] as const).map((c) => (
              <button
                key={c}
                onClick={() => setCurrency(c)}
                className={`rounded-md px-3 py-1 text-xs font-semibold cursor-pointer ${
                  currency === c ? 'bg-[#356AE6] text-white' : 'text-[#697586] hover:text-[#172033]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <Link to="/ai-invoice">
            <Button variant="primary">
              <Sparkles className="h-4 w-4" />
              New AI Invoice
            </Button>
          </Link>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="p-5">
            <div className="flex items-center justify-between text-xs font-medium text-[#697586]">
              <span>Total Invoiced</span>
              <DollarSign className="h-4 w-4 text-[#356AE6]" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[#14243A]">
              {formatCurrency(metrics?.totalInvoiced ?? '0', currency)}
            </p>
            <p className="mt-1 text-xs text-[#697586]">{metrics?.totalInvoices ?? 0} total invoices</p>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between text-xs font-medium text-[#697586]">
              <span>Total Collected</span>
              <CheckCircle2 className="h-4 w-4 text-[#159B69]" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[#159B69]">
              {formatCurrency(metrics?.totalCollected ?? '0', currency)}
            </p>
            <p className="mt-1 text-xs text-[#697586]">{metrics?.paidInvoices ?? 0} paid invoices</p>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between text-xs font-medium text-[#697586]">
              <span>Outstanding Balance</span>
              <Clock className="h-4 w-4 text-[#E8A23A]" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[#172033]">
              {formatCurrency(metrics?.outstandingBalance ?? '0', currency)}
            </p>
            <p className="mt-1 text-xs text-[#697586]">{metrics?.unpaidInvoices ?? 0} unpaid</p>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between text-xs font-medium text-[#697586]">
              <span>Overdue Balance</span>
              <AlertTriangle className="h-4 w-4 text-[#DC5555]" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[#DC5555]">
              {formatCurrency(metrics?.overdueBalance ?? '0', currency)}
            </p>
            <p className="mt-1 text-xs text-[#697586]">Requires follow-up</p>
          </Card>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="mb-4 text-base font-semibold text-[#14243A]">
            Invoice Status Distribution ({currency})
          </h2>
          {data?.statusDistribution?.length ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.statusDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E4E9F0" />
                  <XAxis dataKey="status" tick={{ fontSize: 12, fill: '#697586' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#697586' }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#356AE6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              title="No invoices yet"
              description="Create your first invoice using natural language to see live analytics."
              action={
                <Link to="/ai-invoice">
                  <Button size="sm">
                    <Plus className="h-4 w-4" />
                    Generate Invoice
                  </Button>
                </Link>
              }
            />
          )}
        </Card>

        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#14243A]">Recent Invoices</h2>
            <Link to="/invoices" className="text-xs font-medium text-[#356AE6] hover:underline">
              View all
            </Link>
          </div>
          {data?.recentInvoices?.length ? (
            <div className="divide-y divide-[#E4E9F0]">
              {data.recentInvoices.map((inv: any) => (
                <Link
                  key={inv.id}
                  to={`/invoices/${inv.id}`}
                  className="flex items-center justify-between py-3 hover:bg-[#F7F9FC] px-2 rounded-lg"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#172033]">{inv.invoiceNumber}</p>
                    <p className="text-xs text-[#697586]">{inv.client?.name}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge
                      variant={
                        inv.status === 'PAID'
                          ? 'success'
                          : inv.status === 'OVERDUE'
                            ? 'danger'
                            : 'info'
                      }
                    >
                      {inv.status}
                    </Badge>
                    <span className="text-sm font-semibold tabular-nums">
                      {formatCurrency(inv.total, currency)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <p className="py-10 text-center text-sm text-[#697586]">No recent invoices in {currency}.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
