import { useParams, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Card, Badge, Skeleton } from '@prompttoinvoice/ui';
import { formatCurrency } from '@prompttoinvoice/invoice-engine';
import type { SupportedCurrency } from '@prompttoinvoice/config';
import { useGetClientQuery } from '../../services/endpoints';

export function ClientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: client, isLoading } = useGetClientQuery(id!);

  if (isLoading) return <Skeleton className="h-64 w-full" />;
  if (!client) return <p className="text-sm text-[#DC5555]">Client not found.</p>;

  const currency = (client.currency || 'USD') as SupportedCurrency;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/clients" className="rounded-lg p-2 hover:bg-white">
          <ArrowLeft className="h-4 w-4 text-[#697586]" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-[#14243A]">{client.name}</h1>
          <p className="text-sm text-[#697586]">
            {client.companyName || 'Individual Client'} · {client.email || 'No email'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs text-[#697586]">Outstanding Balance</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#356AE6]">
            {formatCurrency(client.outstandingBalanceTotal ?? '0', currency)}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#697586]">Default Currency</p>
          <p className="mt-1 text-2xl font-bold text-[#14243A]">{currency}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-[#697586]">Payment Terms</p>
          <p className="mt-1 text-2xl font-bold text-[#14243A]">Net {client.paymentTermsDays}</p>
        </Card>
      </div>

      <Card className="p-6">
        <h2 className="mb-4 text-base font-semibold text-[#14243A]">Invoice History</h2>
        {client.invoices?.length ? (
          <div className="divide-y divide-[#E4E9F0]">
            {client.invoices.map((inv: any) => (
              <Link
                key={inv.id}
                to={`/invoices/${inv.id}`}
                className="flex items-center justify-between py-3 hover:bg-[#F7F9FC] px-2 rounded-lg"
              >
                <div>
                  <p className="font-semibold text-[#356AE6]">{inv.invoiceNumber}</p>
                  <p className="text-xs text-[#697586]">Due {String(inv.dueDate).slice(0, 10)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant={inv.status === 'PAID' ? 'success' : 'info'}>{inv.status}</Badge>
                  <span className="font-semibold tabular-nums">
                    {formatCurrency(inv.total, inv.currency as SupportedCurrency)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <p className="text-sm text-[#697586]">No invoices for this client yet.</p>
        )}
      </Card>
    </div>
  );
}
