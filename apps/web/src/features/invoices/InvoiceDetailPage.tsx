import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Mail,
  Ban,
  ExternalLink,
  ArrowLeft,
  Download,
  Building2,
  CreditCard,
  Banknote,
  Link2,
  ReceiptText,
  AlertCircle,
  Copy,
  Check,
  Calendar,
  CopyPlus,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { Card, Badge, Button, Input, Skeleton } from '@prompttoinvoice/ui';
import { formatCurrency } from '@prompttoinvoice/invoice-engine';
import type { SupportedCurrency } from '@prompttoinvoice/config';
import {
  useGetInvoiceQuery,
  useIssueInvoiceMutation,
  useVoidInvoiceMutation,
  useDuplicateInvoiceMutation,
  useSendInvoiceEmailMutation,
  useRecordPaymentMutation,
} from '../../services/endpoints';

const STATUS_META: Record<
  string,
  { label: string; variant: 'success' | 'info' | 'warning' | 'danger' | 'neutral' }
> = {
  DRAFT: { label: 'Draft', variant: 'info' },
  ISSUED: { label: 'Issued', variant: 'info' },
  PARTIALLY_PAID: { label: 'Partially Paid', variant: 'warning' },
  PAID: { label: 'Paid', variant: 'success' },
  OVERDUE: { label: 'Overdue', variant: 'danger' },
  VOID: { label: 'Void', variant: 'neutral' },
};

const PAYMENT_METHODS = [
  { id: 'BANK_TRANSFER', label: 'Bank', icon: Building2 },
  { id: 'CARD', label: 'Card', icon: CreditCard },
  { id: 'CASH', label: 'Cash', icon: Banknote },
  { id: 'STRIPE_LINK', label: 'Link', icon: Link2 },
  { id: 'CHECK', label: 'Check', icon: ReceiptText },
] as const;

export function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: invoice, isLoading } = useGetInvoiceQuery(id!);
  const [issueInvoice, { isLoading: isIssuing }] = useIssueInvoiceMutation();
  const [voidInvoice, { isLoading: isVoiding }] = useVoidInvoiceMutation();
  const [duplicateInvoice, { isLoading: isDuplicating }] = useDuplicateInvoiceMutation();
  const [sendEmail, { isLoading: isSending }] = useSendInvoiceEmailMutation();
  const [recordPayment, { isLoading: isPaying }] = useRecordPaymentMutation();

  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('BANK_TRANSFER');
  const [payNotes, setPayNotes] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (invoice?.outstandingBalance && Number(invoice.outstandingBalance) > 0 && !payAmount) {
      setPayAmount(Number(invoice.outstandingBalance).toFixed(2));
    }
  }, [invoice?.outstandingBalance, payAmount]);

  if (isLoading) return <Skeleton className="h-[520px] w-full rounded-2xl" />;
  if (!invoice) {
    return (
      <Card className="p-10 text-center">
        <p className="text-sm font-medium text-[#DC5555]">Invoice not found.</p>
        <Link to="/invoices" className="mt-3 inline-block text-sm text-[#356AE6] hover:underline">
          ← Back to Invoices
        </Link>
      </Card>
    );
  }

  const currency = invoice.currency as SupportedCurrency;
  const currencySymbol = currency === 'EUR' ? '€' : '$';
  const totalNum = Number(invoice.total ?? 0);
  const paidNum = Number(invoice.amountPaid ?? 0);
  const balanceNum = Number(invoice.outstandingBalance ?? 0);
  const paidPct = totalNum > 0 ? Math.min(100, Math.round((paidNum / totalNum) * 100)) : 0;
  const enteredAmount = Number(payAmount) || 0;
  const remainingAfter = Math.max(0, balanceNum - enteredAmount);
  const isFullPayment = enteredAmount > 0 && Math.abs(enteredAmount - balanceNum) < 0.005;
  const meta = STATUS_META[invoice.status] ?? { label: invoice.status, variant: 'info' as const };
  const canPay =
    invoice.status !== 'DRAFT' && invoice.status !== 'VOID' && balanceNum > 0;

  const handleIssue = async () => {
    setErrorMsg(null);
    setFeedback(null);
    try {
      await issueInvoice(invoice.id).unwrap();
      setFeedback('Invoice issued and immutable snapshot recorded.');
    } catch (err: any) {
      setErrorMsg(err?.data?.error?.message || 'Failed to issue invoice.');
    }
  };

  const handleSend = async () => {
    setErrorMsg(null);
    setFeedback(null);
    try {
      await sendEmail({ id: invoice.id }).unwrap();
      setFeedback('Invoice email dispatched successfully.');
    } catch (err: any) {
      setErrorMsg(err?.data?.error?.message || 'Failed to send invoice email.');
    }
  };

  const handleDuplicate = async () => {
    setErrorMsg(null);
    try {
      const dup = await duplicateInvoice(invoice.id).unwrap();
      if (dup?.id) navigate(`/invoices/${dup.id}`);
    } catch (err: any) {
      setErrorMsg(err?.data?.error?.message || 'Failed to duplicate invoice.');
    }
  };

  const handleVoid = async () => {
    setErrorMsg(null);
    setFeedback(null);
    try {
      await voidInvoice(invoice.id).unwrap();
      setFeedback('Invoice has been voided.');
    } catch (err: any) {
      setErrorMsg(err?.data?.error?.message || 'Failed to void invoice.');
    }
  };

  const handleCopyPayLink = async () => {
    if (!invoice.paymentLinkToken) return;
    const url = `${window.location.origin}/pay/${invoice.paymentLinkToken}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleDownloadPdf = async () => {
    setErrorMsg(null);
    const orgId = localStorage.getItem('pti_active_org_id') ?? '';
    const res = await fetch(`/api/v1/documents/invoices/${invoice.id}/pdf`, {
      credentials: 'include',
      headers: { 'x-organization-id': orgId },
    });
    if (!res.ok) {
      setErrorMsg('Failed to generate invoice PDF.');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${invoice.invoiceNumber}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);

    if (!Number.isFinite(enteredAmount) || enteredAmount <= 0) {
      setErrorMsg('Please enter a payment amount greater than 0.');
      return;
    }
    if (enteredAmount > balanceNum + 0.001) {
      setErrorMsg(
        `Payment cannot exceed the remaining balance (${formatCurrency(balanceNum, currency)}).`,
      );
      return;
    }

    try {
      await recordPayment({
        invoiceId: invoice.id,
        amount: enteredAmount.toFixed(2),
        method: payMethod,
        notes: payNotes.trim() || undefined,
      }).unwrap();
      setPayAmount('');
      setPayNotes('');
      setFeedback(
        isFullPayment
          ? `Full payment of ${formatCurrency(enteredAmount, currency)} recorded. Invoice marked as PAID.`
          : `Partial payment of ${formatCurrency(enteredAmount, currency)} recorded and balance updated.`,
      );
    } catch (err: any) {
      setErrorMsg(err?.data?.error?.message || 'Failed to record payment.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Executive Top Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <Link
            to="/invoices"
            className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E4E9F0] bg-white text-[#475467] hover:bg-[#F7F9FC] hover:text-[#101C35]"
            aria-label="Back to invoices"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold tracking-tight text-[#101C35]">
                {invoice.invoiceNumber}
              </h1>
              <Badge variant={meta.variant}>{meta.label}</Badge>
              <span className="rounded-md bg-[#EEF3FF] px-2 py-0.5 text-[11px] font-bold text-[#356AE6]">
                {currency}
              </span>
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#68758B]">
              <span className="font-medium text-[#172033]">{invoice.client?.name}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                Issued {String(invoice.issueDate).slice(0, 10)}
              </span>
              <span>·</span>
              <span>Due {String(invoice.dueDate).slice(0, 10)}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleDownloadPdf}>
            <Download className="h-4 w-4" />
            Download PDF
          </Button>
          <Button variant="outline" size="sm" onClick={handleDuplicate} loading={isDuplicating}>
            <CopyPlus className="h-4 w-4" />
            Duplicate
          </Button>
          {invoice.status === 'DRAFT' && (
            <Button size="sm" onClick={handleIssue} loading={isIssuing}>
              <CheckCircle2 className="h-4 w-4" />
              Issue Invoice
            </Button>
          )}
          {invoice.status !== 'DRAFT' && invoice.status !== 'VOID' && (
            <>
              <Button variant="secondary" size="sm" onClick={handleSend} loading={isSending}>
                <Mail className="h-4 w-4" />
                Send Email
              </Button>
              {invoice.paymentLinkToken && (
                <>
                  <Button variant="outline" size="sm" onClick={handleCopyPayLink}>
                    {copiedLink ? (
                      <Check className="h-4 w-4 text-[#159B69]" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    {copiedLink ? 'Copied' : 'Copy Link'}
                  </Button>
                  <Link to={`/pay/${invoice.paymentLinkToken}`} target="_blank">
                    <Button variant="outline" size="sm">
                      <ExternalLink className="h-4 w-4" />
                      Payment Link
                    </Button>
                  </Link>
                </>
              )}
            </>
          )}
          {invoice.status !== 'VOID' && paidNum === 0 && (
            <Button variant="danger" size="sm" onClick={handleVoid} loading={isVoiding}>
              <Ban className="h-4 w-4" />
              Void
            </Button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#159B69]" />
          <span>{feedback}</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-[#F7C6C6] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B42318]"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-[#DC5555]" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Executive KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#68758B]">
            Invoice Total
          </p>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-[#101C35]">
            {formatCurrency(totalNum, currency)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#68758B]">
            Amount Paid
          </p>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-[#159B69]">
            {formatCurrency(paidNum, currency)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#68758B]">
            Balance Due
          </p>
          <p
            className={`mt-1 text-xl font-extrabold tabular-nums ${
              balanceNum <= 0
                ? 'text-[#159B69]'
                : invoice.status === 'OVERDUE'
                  ? 'text-[#DC5555]'
                  : 'text-[#B97717]'
            }`}
          >
            {formatCurrency(balanceNum, currency)}
          </p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#68758B]">
            <span>Collection</span>
            <span className="tabular-nums text-[#101C35]">{paidPct}%</span>
          </div>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#EDF1F7]">
            <div
              className="h-full rounded-full bg-[#159B69] transition-all duration-300"
              style={{ width: `${paidPct}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-[#68758B]">
            {balanceNum <= 0 ? 'Fully settled' : 'Awaiting settlement'}
          </p>
        </Card>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Crisp Paper Invoice Sheet */}
        <div className="xl:col-span-8">
          <div className="overflow-hidden rounded-2xl border border-[#DCE3EE] bg-white shadow-sm">
            <div className="h-1.5 w-full bg-[#101C35]" />

            <div className="space-y-7 p-6 sm:p-8">
              {/* From / Bill To Header */}
              <div className="grid grid-cols-1 gap-6 border-b border-[#E4E9F0] pb-6 sm:grid-cols-2">
                <div className="space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#356AE6]">
                    From
                  </p>
                  <p className="text-lg font-extrabold text-[#101C35]">
                    {invoice.businessProfile?.displayName}
                  </p>
                  {invoice.businessProfile?.legalName &&
                    invoice.businessProfile.legalName !== invoice.businessProfile.displayName && (
                      <p className="text-xs font-medium text-[#475467]">
                        {invoice.businessProfile.legalName}
                      </p>
                    )}
                  {invoice.businessProfile?.email && (
                    <p className="text-xs text-[#697586]">{invoice.businessProfile.email}</p>
                  )}
                </div>

                <div className="space-y-1 sm:text-right">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#697586]">
                    Bill To
                  </p>
                  <p className="text-lg font-extrabold text-[#101C35]">{invoice.client?.name}</p>
                  {invoice.client?.companyName && (
                    <p className="text-xs font-medium text-[#475467]">
                      {invoice.client.companyName}
                    </p>
                  )}
                  {invoice.client?.email && (
                    <p className="text-xs text-[#697586]">{invoice.client.email}</p>
                  )}
                </div>
              </div>

              {/* Metadata Strip */}
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#EDF1F7] bg-[#F9FBFD] p-4 sm:grid-cols-4 text-xs">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#68758B]">
                    Invoice #
                  </p>
                  <p className="mt-0.5 font-bold text-[#101C35]">{invoice.invoiceNumber}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#68758B]">
                    Issue Date
                  </p>
                  <p className="mt-0.5 font-semibold text-[#101C35]">
                    {String(invoice.issueDate).slice(0, 10)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#68758B]">
                    Due Date
                  </p>
                  <p className="mt-0.5 font-semibold text-[#101C35]">
                    {String(invoice.dueDate).slice(0, 10)}
                  </p>
                </div>
                <div className="sm:text-right">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#68758B]">
                    Currency
                  </p>
                  <p className="mt-0.5 font-bold text-[#356AE6]">{currency}</p>
                </div>
              </div>

              {/* Line Items Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#E4E9F0] text-left text-[11px] font-bold uppercase tracking-wider text-[#697586]">
                      <th className="py-2.5">Description</th>
                      <th className="py-2.5 text-right">Qty</th>
                      <th className="py-2.5 text-right">Unit Price</th>
                      <th className="py-2.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF1F7]">
                    {invoice.items?.map((item: any) => (
                      <tr key={item.id}>
                        <td className="py-3.5 font-medium text-[#101C35]">{item.description}</td>
                        <td className="py-3.5 text-right tabular-nums text-[#697586]">
                          {item.quantity} {item.unit}
                        </td>
                        <td className="py-3.5 text-right tabular-nums text-[#475467]">
                          {formatCurrency(item.unitPrice, currency)}
                        </td>
                        <td className="py-3.5 text-right font-semibold tabular-nums text-[#101C35]">
                          {formatCurrency(item.totalAmount, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals Summary */}
              <div className="flex flex-col justify-between gap-4 border-t border-[#E4E9F0] pt-5 sm:flex-row sm:items-end">
                <div className="max-w-sm text-xs text-[#697586] space-y-1">
                  {invoice.notes && (
                    <>
                      <p className="font-semibold text-[#172033]">Notes</p>
                      <p>{invoice.notes}</p>
                    </>
                  )}
                  {invoice.paymentInstructions && (
                    <>
                      <p className="pt-2 font-semibold text-[#172033]">Payment Instructions</p>
                      <p>{invoice.paymentInstructions}</p>
                    </>
                  )}
                </div>

                <div className="w-full max-w-xs space-y-2 text-sm">
                  <div className="flex justify-between text-[#697586]">
                    <span>Subtotal</span>
                    <span className="tabular-nums font-medium">
                      {formatCurrency(invoice.subtotal, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#697586]">
                    <span>Discount</span>
                    <span className="tabular-nums font-medium">
                      -{formatCurrency(invoice.discountTotal, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#697586]">
                    <span>Tax</span>
                    <span className="tabular-nums font-medium">
                      {formatCurrency(invoice.taxTotal, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[#E4E9F0] pt-2.5 text-base font-extrabold text-[#101C35]">
                    <span>Total</span>
                    <span className="tabular-nums">{formatCurrency(invoice.total, currency)}</span>
                  </div>
                  <div className="flex justify-between text-[#159B69] font-medium">
                    <span>Paid</span>
                    <span className="tabular-nums">-{formatCurrency(paidNum, currency)}</span>
                  </div>
                  <div className="flex justify-between border-t border-[#101C35]/10 pt-2 text-base font-extrabold text-[#356AE6]">
                    <span>Balance Due</span>
                    <span className="tabular-nums">{formatCurrency(balanceNum, currency)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Premium Record Payment Card + Audit Timeline */}
        <div className="space-y-6 xl:col-span-4">
          {canPay ? (
            <div className="overflow-hidden rounded-2xl border border-[#DCE3EE] bg-white shadow-sm">
              {/* Dark Navy Card Header */}
              <div className="bg-[#101C35] p-5 text-white">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9BB4FF]">
                    <ShieldCheck className="h-4 w-4" />
                    Record Payment
                  </span>
                  <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                    {currency}
                  </span>
                </div>
                <p className="mt-3 text-[11px] font-medium uppercase tracking-wider text-white/55">
                  Balance Due
                </p>
                <p className="mt-0.5 text-2xl font-extrabold tabular-nums text-white">
                  {formatCurrency(balanceNum, currency)}
                </p>
              </div>

              <form onSubmit={handleRecordPayment} className="space-y-4 p-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="detail-pay-amount"
                      className="text-xs font-semibold text-[#101C35]"
                    >
                      Amount ({currency})
                    </label>
                    <div className="flex gap-1">
                      {[
                        { label: '25%', value: balanceNum * 0.25 },
                        { label: '50%', value: balanceNum * 0.5 },
                        { label: 'Full Due', value: balanceNum },
                      ].map((chip) => (
                        <button
                          key={chip.label}
                          type="button"
                          onClick={() => setPayAmount(chip.value.toFixed(2))}
                          className={`rounded-md px-2 py-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                            Math.abs(enteredAmount - chip.value) < 0.01
                              ? 'bg-[#4169F5] text-white'
                              : 'border border-[#DCE3EE] bg-[#F7F9FD] text-[#475467] hover:bg-[#EEF3FF] hover:text-[#4169F5]'
                          }`}
                        >
                          {chip.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="relative flex items-center">
                    <span className="pointer-events-none absolute left-3.5 text-base font-bold text-[#68758B]">
                      {currencySymbol}
                    </span>
                    <input
                      id="detail-pay-amount"
                      type="number"
                      min="0.01"
                      max={balanceNum.toFixed(2)}
                      step="0.01"
                      required
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      className="h-11 w-full rounded-xl border border-[#DCE3EE] bg-[#F9FBFD] pl-8 pr-3 text-base font-extrabold tabular-nums text-[#101C35] focus:border-[#4169F5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4169F5]/20"
                    />
                  </div>
                  <p className="text-[11px] text-[#68758B]">
                    Remaining after payment:{' '}
                    <strong className={remainingAfter <= 0.005 ? 'text-[#159B69]' : 'text-[#101C35]'}>
                      {formatCurrency(remainingAfter, currency)}
                    </strong>
                  </p>
                </div>

                {/* Method Icon Grid */}
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[#101C35]">Payment Method</p>
                  <div className="grid grid-cols-5 gap-1.5">
                    {PAYMENT_METHODS.map((m) => {
                      const Icon = m.icon;
                      const active = payMethod === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setPayMethod(m.id)}
                          className={`flex flex-col items-center justify-center gap-1 rounded-lg border py-2 text-[10px] font-semibold transition-all cursor-pointer ${
                            active
                              ? 'border-[#4169F5] bg-[#EEF3FF] text-[#4169F5]'
                              : 'border-[#E5EAF2] bg-white text-[#68758B] hover:border-[#C7D2E5] hover:text-[#101C35]'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span>{m.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <Input
                  label="Reference / Notes (Optional)"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="Wire ref or receipt note"
                />

                <Button type="submit" loading={isPaying} className="h-11 w-full font-semibold">
                  <CheckCircle2 className="h-4 w-4" />
                  {isFullPayment ? 'Mark as Paid' : 'Record Partial Payment'}
                </Button>

                <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#68758B]">
                  <Lock className="h-3 w-3 text-[#16A36A]" />
                  Updates ledger & audit trail immediately
                </p>
              </form>
            </div>
          ) : invoice.status === 'PAID' ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#159B69] text-white">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-emerald-900">Paid in Full</p>
                  <p className="text-xs text-emerald-700">
                    {formatCurrency(paidNum, currency)} collected · {formatCurrency(0, currency)} due
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {/* Audit Timeline */}
          <Card className="p-5">
            <h2 className="mb-4 text-sm font-bold text-[#101C35]">Audit Timeline</h2>
            {invoice.events?.length ? (
              <div className="relative space-y-4 before:absolute before:left-[5px] before:top-2 before:bottom-2 before:w-[2px] before:bg-[#E4E9F0]">
                {invoice.events.map((ev: any) => (
                  <div key={ev.id} className="relative flex items-start gap-3 pl-5">
                    <span className="absolute left-0 top-1.5 h-3 w-3 rounded-full border-2 border-white bg-[#356AE6] shadow-xs" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#101C35]">
                        {String(ev.eventType).replace(/_/g, ' ')}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#68758B]">
                        {new Date(ev.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#68758B]">No events recorded yet.</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
