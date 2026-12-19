import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, CreditCard } from 'lucide-react';
import { Card, Badge, Skeleton, Button } from '@prompttoinvoice/ui';
import { formatCurrency } from '@prompttoinvoice/invoice-engine';
import type { SupportedCurrency } from '@prompttoinvoice/config';
import { useGetPublicInvoiceQuery, usePayPublicInvoiceMutation } from '../../services/endpoints';
import {
  CheckoutPaymentPanel,
  type CheckoutSubmission,
} from '../../components/shared/CheckoutPaymentPanel';

export function PublicPaymentPage() {
  const { token } = useParams<{ token: string }>();
  const { data: invoice, isLoading, isError, refetch } = useGetPublicInvoiceQuery(token!);
  const [payPublic, { isLoading: isPaying }] = usePayPublicInvoiceMutation();
  const [showCheckout, setShowCheckout] = useState(false);
  const [receipt, setReceipt] = useState<any>(null);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F7F9FC] p-8">
        <Skeleton className="mx-auto h-96 max-w-2xl" />
      </div>
    );
  }

  if (isError || !invoice) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F9FC] p-4">
        <Card className="p-8 text-center">
          <h1 className="text-lg font-bold text-[#DC5555]">Invalid Payment Link</h1>
          <p className="mt-2 text-sm text-[#697586]">This invoice link is expired or unavailable.</p>
        </Card>
      </div>
    );
  }

  const currency = invoice.currency as SupportedCurrency;
  const balanceDue = Number(invoice.outstandingBalance);

  const handlePaySubmit = async (data: CheckoutSubmission) => {
    const res = await payPublic({
      token: token!,
      amount: invoice.outstandingBalance,
      method: data.paymentMethod,
      cardLast4: data.cardLast4,
      cardBrand: data.cardBrand,
      cardholderName: data.cardholderName,
    }).unwrap();
    setReceipt(res);
    setShowCheckout(false);
    await refetch();
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] py-12 px-4">
      <div className="mx-auto max-w-2xl space-y-6">
        {receipt && (
          <Card className="border-[#BBEFD9] bg-[#ECFDF5] p-5 flex items-center gap-3 text-[#159B69]">
            <CheckCircle2 className="h-6 w-6 shrink-0" />
            <div>
              <p className="font-bold text-sm">Payment Confirmed</p>
              <p className="text-xs">
                Reference: {receipt.externalPaymentId} · Amount:{' '}
                {formatCurrency(receipt.amount, currency)}
              </p>
            </div>
          </Card>
        )}

        <Card className="p-8 space-y-6">
          <div className="flex items-start justify-between border-b border-[#E4E9F0] pb-4">
            <div>
              <h1 className="text-xl font-bold text-[#14243A]">
                {invoice.businessProfile.displayName}
              </h1>
              <p className="text-xs text-[#697586]">{invoice.businessProfile.email}</p>
            </div>
            <div className="text-right">
              <Badge variant={invoice.status === 'PAID' ? 'success' : 'info'}>
                {invoice.status}
              </Badge>
              <p className="mt-1 font-bold text-[#172033]">{invoice.invoiceNumber}</p>
            </div>
          </div>

          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E4E9F0] text-left text-xs uppercase text-[#697586]">
                <th className="py-2">Description</th>
                <th className="py-2 text-right">Qty</th>
                <th className="py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E9F0]">
              {invoice.items.map((item: any, idx: number) => (
                <tr key={idx}>
                  <td className="py-2.5">{item.description}</td>
                  <td className="py-2.5 text-right tabular-nums">{item.quantity}</td>
                  <td className="py-2.5 text-right font-semibold tabular-nums">
                    {formatCurrency(item.totalAmount, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="border-t border-[#E4E9F0] pt-4 flex items-center justify-between">
            <span className="text-sm font-medium text-[#697586]">Balance Due</span>
            <span className="text-2xl font-bold tabular-nums text-[#356AE6]">
              {formatCurrency(invoice.outstandingBalance, currency)}
            </span>
          </div>

          {balanceDue > 0 && !showCheckout && (
            <Button onClick={() => setShowCheckout(true)} className="w-full" size="lg">
              <CreditCard className="h-4 w-4" />
              Pay {formatCurrency(invoice.outstandingBalance, currency)} Online
            </Button>
          )}

          {balanceDue > 0 && showCheckout && (
            <div className="border-t border-[#E4E9F0] pt-6">
              <h2 className="mb-4 text-sm font-bold text-[#101C35]">Online Invoice Payment</h2>
              <CheckoutPaymentPanel
                amountLabel={formatCurrency(invoice.outstandingBalance, currency)}
                loading={isPaying}
                onCancel={() => setShowCheckout(false)}
                onSubmit={handlePaySubmit}
              />
            </div>
          )}

          {invoice.paymentInstructions && (
            <div className="rounded-lg bg-[#F7F9FC] p-4 text-xs text-[#697586]">
              <strong className="text-[#172033]">Payment Instructions:</strong>
              <p className="mt-1">{invoice.paymentInstructions}</p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
