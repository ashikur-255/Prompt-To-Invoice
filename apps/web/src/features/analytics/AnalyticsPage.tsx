import { useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Card, Skeleton, EmptyState } from '@prompttoinvoice/ui';
import { formatCurrency } from '@prompttoinvoice/invoice-engine';
import { useGetDashboardQuery } from '../../services/endpoints';

const COLORS = ['#356AE6', '#159B69', '#E8A23A', '#DC5555', '#697586'];

export function AnalyticsPage() {
  const [currency, setCurrency] = useState<'USD' | 'EUR'>('USD');
  const { data, isLoading } = useGetDashboardQuery({ currency });

  const statusData = (data?.statusDistribution ?? []).map((s: any) => ({
    name: s.status,
    count: s.count,
    total: Number(s.total),
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#14243A]">Financial Analytics</h1>
          <p className="text-sm text-[#697586]">
            Currency-isolated reporting ({currency}) — never mixing USD and EUR totals
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-[#E4E9F0] bg-white p-1">
          {(['USD', 'EUR'] as const).map((c) => (
            <button
              key={c}
              onClick={() => setCurrency(c)}
              className={`rounded-md px-3 py-1 text-xs font-semibold cursor-pointer ${
                currency === c ? 'bg-[#356AE6] text-white' : 'text-[#697586]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-80 w-full" />
      ) : statusData.length === 0 ? (
        <EmptyState
          title={`No ${currency} financial data yet`}
          description="Issue and collect invoices in this currency to populate revenue analytics."
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card className="p-6">
            <h2 className="mb-4 text-base font-semibold text-[#14243A]">
              Invoiced Amount by Status ({currency})
            </h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E4E9F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#697586' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#697586' }} />
                  <Tooltip formatter={(val: any) => formatCurrency(String(val), currency)} />
                  <Bar dataKey="total" fill="#356AE6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="mb-4 text-base font-semibold text-[#14243A]">
              Invoice Count Distribution ({currency})
            </h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={statusData} dataKey="count" nameKey="name" outerRadius={95} label>
                    {statusData.map((_: unknown, idx: number) => (
                      <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
