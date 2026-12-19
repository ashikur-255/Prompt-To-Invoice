import { Link } from 'react-router-dom';
import { CreditCard } from 'lucide-react';
import { Card, Badge, EmptyState, Skeleton } from '@prompttoinvoice/ui';
import { formatCurrency } from '@prompttoinvoice/invoice-engine';
import type { SupportedCurrency } from '@prompttoinvoice/config';
import { useListPaymentsQuery } from '../../services/endpoints';

export function PaymentsPage() {
  const { data, isLoading } = useListPaymentsQuery({});
  const payments = data?.items ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#14243A]">Payments</h1>
        <p className="text-sm text-[#697586]">Customer payment history, allocations, and settlement status</p>
      </div>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : payments.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<CreditCard className="h-6 w-6" />}
              title="No payments recorded yet"
              description="Payments recorded manually or collected via Stripe payment links will appear here."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E4E9F0] bg-[#F7F9FC] text-left text-xs uppercase text-[#697586]">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E9F0]">
                {payments.map((p: any) => {
                  const inv = p.allocations?.[0]?.invoice;
                  return (
                    <tr key={p.id} className="hover:bg-[#F7F9FC]">
                      <td className="px-4 py-3 text-[#697586]">
                        {new Date(p.paidAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#172033]">{p.client?.name}</td>
                      <td className="px-4 py-3">
                        {inv ? (
                          <Link to={`/invoices/${inv.id}`} className="text-[#356AE6] hover:underline">
                            {inv.invoiceNumber}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-3 text-[#697586]">{p.method}</td>
                      <td className="px-4 py-3">
                        <Badge variant="success">{p.status}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">
                        {formatCurrency(p.amount, p.currency as SupportedCurrency)}
                      </td>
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
