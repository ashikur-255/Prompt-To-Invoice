import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Sparkles,
  FileText,
  CreditCard,
  CheckCircle2,
  Eye,
  AlertCircle,
  Send,
  X,
  Building2,
  Banknote,
  Link2,
  ReceiptText,
  Lock,
} from 'lucide-react';
import {
  Card,
  Badge,
  Button,
  Input,
  EmptyState,
  Skeleton,
} from '@prompttoinvoice/ui';
import { formatCurrency } from '@prompttoinvoice/invoice-engine';
import type { SupportedCurrency } from '@prompttoinvoice/config';
import {
  useListInvoicesQuery,
  useRecordPaymentMutation,
  useIssueInvoiceMutation,
} from '../../services/endpoints';

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Draft',
  ISSUED: 'Issued',
  PARTIALLY_PAID: 'Partially Paid',
  PAID: 'Paid',
  OVERDUE: 'Overdue',
  VOID: 'Void',
};

function statusVariant(status: string): 'success' | 'neutral' | 'danger' | 'warning' | 'info' {
  if (status === 'PAID') return 'success';
  if (status === 'VOID') return 'neutral';
  if (status === 'OVERDUE') return 'danger';
  if (status === 'PARTIALLY_PAID') return 'warning';
  return 'info';
}

export function InvoicesPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [currency, setCurrency] = useState('');
  const [payTarget, setPayTarget] = useState<any | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('BANK_TRANSFER');
  const [payNotes, setPayNotes] = useState('');
  const [payError, setPayError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const { data, isLoading } = useListInvoicesQuery({
    search: search.trim() || undefined,
    status: status || undefined,
    currency: currency || undefined,
  });
  const [recordPayment, { isLoading: isRecording }] = useRecordPaymentMutation();
  const [issueInvoice, { isLoading: isIssuing }] = useIssueInvoiceMutation();

  const invoices = data?.items ?? [];

  const paidCount = invoices.filter((i: any) => i.status === 'PAID').length;
  const dueCount = invoices.filter(
    (i: any) =>
      ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'].includes(i.status) &&
      Number(i.outstandingBalance) > 0,
  ).length;
  const draftCount = invoices.filter((i: any) => i.status === 'DRAFT').length;

  const openPayModal = (inv: any) => {
    setPayTarget(inv);
    setPayAmount(Number(inv.outstandingBalance).toFixed(2));
    setPayMethod('BANK_TRANSFER');
    setPayNotes('');
    setPayError(null);
    setNotice(null);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setPayError(null);

    const remaining = Number(payTarget.outstandingBalance);
    const amountNum = Number(payAmount);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setPayError('Please enter a valid payment amount greater than 0.');
      return;
    }
    if (amountNum > remaining + 0.001) {
      setPayError(
        `Amount cannot exceed the remaining balance (${formatCurrency(remaining, payTarget.currency as SupportedCurrency)}).`,
      );
      return;
    }

    try {
      await recordPayment({
        invoiceId: payTarget.id,
        amount: amountNum.toFixed(2),
        method: payMethod,
        notes: payNotes.trim() || undefined,
      }).unwrap();

      const isFull = Math.abs(amountNum - remaining) < 0.005;
      setNotice(
        isFull
          ? `Invoice ${payTarget.invoiceNumber} marked as PAID (${formatCurrency(amountNum, payTarget.currency as SupportedCurrency)} recorded).`
          : `Partial payment of ${formatCurrency(amountNum, payTarget.currency as SupportedCurrency)} recorded for ${payTarget.invoiceNumber}.`,
      );
      setPayTarget(null);
    } catch (err: any) {
      setPayError(err?.data?.error?.message || 'Failed to record payment. Please try again.');
    }
  };

  const handleIssueDraft = async (inv: any) => {
    setNotice(null);
    try {
      await issueInvoice(inv.id).unwrap();
      setNotice(`Invoice ${inv.invoiceNumber} has been issued.`);
    } catch (err: any) {
      setPayError(err?.data?.error?.message || 'Failed to issue invoice.');
    }
  };

  const payTargetCurrency = (payTarget?.currency || 'USD') as SupportedCurrency;
  const payTargetTotal = Number(payTarget?.total ?? 0);
  const payTargetBalance = Number(payTarget?.outstandingBalance ?? 0);
  const payTargetPaid = Math.max(0, payTargetTotal - payTargetBalance);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#14243A]">Invoices</h1>
          <p className="text-sm text-[#697586]">
            Manage drafts, issued invoices, due payments, and PDFs
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/invoices/new">
            <Button variant="outline">New Draft</Button>
          </Link>
          <Link to="/ai-invoice">
            <Button variant="primary">
              <Sparkles className="h-4 w-4" />
              Create with AI
            </Button>
          </Link>
        </div>
      </div>

      {notice && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#159B69]" />
          <span>{notice}</span>
        </div>
      )}

      {/* Compact Summary KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs font-medium text-[#697586]">Showing Invoices</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#14243A]">{invoices.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-[#697586]">Due / Open</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#E8A23A]">{dueCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-[#697586]">Paid</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#159B69]">{paidCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-[#697586]">Drafts</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#356AE6]">{draftCount}</p>
        </Card>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-[#697586]" />
            <Input
              className="pl-9"
              placeholder="Search by invoice # or client..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="h-10 rounded-lg border border-[#E4E9F0] bg-white px-3 text-sm"
            aria-label="Filter by status"
          >
            <option value="">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="ISSUED">Issued</option>
            <option value="PARTIALLY_PAID">Partially Paid</option>
            <option value="PAID">Paid</option>
            <option value="OVERDUE">Overdue</option>
            <option value="VOID">Void</option>
          </select>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="h-10 rounded-lg border border-[#E4E9F0] bg-white px-3 text-sm"
            aria-label="Filter by currency"
          >
            <option value="">All Currencies</option>
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
          </select>
        </div>
      </Card>

      {/* Invoices Table */}
      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : invoices.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<FileText className="h-6 w-6" />}
              title="No invoices found"
              description="Generate a new invoice in seconds using our AI Invoice Generator."
              action={
                <Link to="/ai-invoice">
                  <Button size="sm">Create Invoice</Button>
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E4E9F0] bg-[#F7F9FC] text-left text-xs uppercase text-[#697586]">
                  <th className="px-4 py-3">Invoice #</th>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Issue Date</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Balance Due</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E9F0]">
                {invoices.map((inv: any) => {
                  const invCurrency = inv.currency as SupportedCurrency;
                  const balanceNum = Number(inv.outstandingBalance ?? 0);
                  const canPay =
                    balanceNum > 0 &&
                    ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'].includes(inv.status);

                  return (
                    <tr key={inv.id} className="hover:bg-[#F7F9FC]">
                      <td className="px-4 py-3 font-semibold text-[#356AE6]">
                        <Link to={`/invoices/${inv.id}`} className="hover:underline">
                          {inv.invoiceNumber}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-[#172033]">{inv.client?.name}</td>
                      <td className="px-4 py-3 text-[#697586]">
                        {String(inv.issueDate).slice(0, 10)}
                      </td>
                      <td className="px-4 py-3 text-[#697586]">
                        {String(inv.dueDate).slice(0, 10)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={statusVariant(inv.status)}>
                          {STATUS_LABELS[inv.status] ?? inv.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right font-medium tabular-nums">
                        {formatCurrency(inv.total, invCurrency)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums">
                        {balanceNum <= 0 ? (
                          <span className="text-[#159B69]">
                            {formatCurrency('0', invCurrency)}
                          </span>
                        ) : (
                          <span
                            className={
                              inv.status === 'OVERDUE' ? 'text-[#DC5555]' : 'text-[#B97717]'
                            }
                          >
                            {formatCurrency(inv.outstandingBalance, invCurrency)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {canPay && (
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={() => openPayModal(inv)}
                            >
                              <CreditCard className="h-3.5 w-3.5" />
                              Pay Due
                            </Button>
                          )}
                          {inv.status === 'DRAFT' && (
                            <Button
                              size="sm"
                              variant="outline"
                              loading={isIssuing}
                              onClick={() => handleIssueDraft(inv)}
                            >
                              <Send className="h-3.5 w-3.5" />
                              Issue
                            </Button>
                          )}
                          {inv.status === 'PAID' && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 text-xs font-semibold text-[#159B69]">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Paid
                            </span>
                          )}
                          <Link
                            to={`/invoices/${inv.id}`}
                            className="inline-flex h-8 items-center justify-center rounded-lg border border-[#E4E9F0] bg-white px-2.5 text-xs font-medium text-[#475467] hover:bg-[#F7F9FC] hover:text-[#14243A]"
                            title="View invoice details"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Modern Executive Record Payment Modal */}
      {payTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1426]/65 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`Record Payment — ${payTarget.invoiceNumber}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setPayTarget(null);
          }}
        >
          {(() => {
            const amountNum = Number(payAmount) || 0;
            const afterBalance = Math.max(0, payTargetBalance - amountNum);
            const paidPct =
              payTargetTotal > 0
                ? Math.min(100, Math.round((payTargetPaid / payTargetTotal) * 100))
                : 0;
            const isFull =
              amountNum > 0 && Math.abs(amountNum - payTargetBalance) < 0.005;
            const currencySymbol = payTargetCurrency === 'EUR' ? '€' : '$';
            const methods = [
              { id: 'BANK_TRANSFER', label: 'Bank', icon: Building2 },
              { id: 'CARD', label: 'Card', icon: CreditCard },
              { id: 'CASH', label: 'Cash', icon: Banknote },
              { id: 'STRIPE_LINK', label: 'Link', icon: Link2 },
              { id: 'CHECK', label: 'Check', icon: ReceiptText },
            ];

            return (
              <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/10 bg-white shadow-2xl">
                {/* Dark Navy Summary Header */}
                <div className="bg-[#101C35] p-6 text-white">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <span className="inline-flex items-center rounded-full border border-[#4169F5]/40 bg-[#4169F5]/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#9BB4FF]">
                        {payTarget.invoiceNumber}
                      </span>
                      <h2 className="mt-2 text-lg font-bold leading-snug">
                        Record Due Payment
                      </h2>
                      <p className="text-xs text-white/65">
                        {payTarget.client?.name || 'Customer Invoice'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPayTarget(null)}
                      className="rounded-lg p-1.5 text-white/65 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                      aria-label="Close modal"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  <div className="mt-5 grid grid-cols-3 gap-3 rounded-xl border border-white/10 bg-white/5 p-3.5">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-white/55">
                        Invoice Total
                      </p>
                      <p className="mt-0.5 text-sm font-bold tabular-nums">
                        {formatCurrency(payTargetTotal, payTargetCurrency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-white/55">
                        Paid So Far
                      </p>
                      <p className="mt-0.5 text-sm font-bold tabular-nums text-[#34D399]">
                        {formatCurrency(payTargetPaid, payTargetCurrency)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-white/55">
                        Balance Due
                      </p>
                      <p className="mt-0.5 text-base font-extrabold tabular-nums text-[#FCD34D]">
                        {formatCurrency(payTargetBalance, payTargetCurrency)}
                      </p>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="mt-3">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                      <div
                        className="h-full rounded-full bg-[#34D399] transition-all duration-300"
                        style={{ width: `${paidPct}%` }}
                      />
                    </div>
                    <p className="mt-1 text-right text-[11px] text-white/60">
                      {paidPct}% collected before this payment
                    </p>
                  </div>
                </div>

                {/* Payment Form */}
                <form onSubmit={handleRecordPayment} className="space-y-5 p-6">
                  {payError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-[#F7C6C6] bg-[#FEF2F2] p-3 text-xs font-medium text-[#B42318]"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC5555]" />
                      <span>{payError}</span>
                    </div>
                  )}

                  {/* Amount Input with Quick Chips */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="record-payment-amount"
                        className="text-sm font-semibold text-[#101C35]"
                      >
                        Payment Amount ({payTargetCurrency})
                      </label>
                      <div className="flex gap-1.5">
                        {[
                          { label: '25%', value: payTargetBalance * 0.25 },
                          { label: '50%', value: payTargetBalance * 0.5 },
                          { label: 'Full Due', value: payTargetBalance },
                        ].map((chip) => (
                          <button
                            key={chip.label}
                            type="button"
                            onClick={() => setPayAmount(chip.value.toFixed(2))}
                            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                              Math.abs(amountNum - chip.value) < 0.01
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
                        id="record-payment-amount"
                        type="number"
                        min="0.01"
                        max={payTargetBalance.toFixed(2)}
                        step="0.01"
                        required
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        className="h-12 w-full rounded-xl border border-[#DCE3EE] bg-[#F9FBFD] pl-8 pr-4 text-lg font-extrabold tabular-nums text-[#101C35] focus:border-[#4169F5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4169F5]/20"
                      />
                    </div>
                    <p className="text-xs text-[#68758B]">
                      Remaining balance after this payment:{' '}
                      <strong
                        className={
                          afterBalance <= 0.005 ? 'text-[#159B69]' : 'text-[#101C35]'
                        }
                      >
                        {formatCurrency(afterBalance, payTargetCurrency)}
                      </strong>
                      {afterBalance <= 0.005 && ' (Paid in full)'}
                    </p>
                  </div>

                  {/* Method Icon Grid */}
                  <div className="space-y-2">
                    <p className="text-sm font-semibold text-[#101C35]">Payment Method</p>
                    <div className="grid grid-cols-5 gap-2">
                      {methods.map((m) => {
                        const Icon = m.icon;
                        const active = payMethod === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setPayMethod(m.id)}
                            className={`flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 text-[11px] font-semibold transition-all cursor-pointer ${
                              active
                                ? 'border-[#4169F5] bg-[#EEF3FF] text-[#4169F5] shadow-xs'
                                : 'border-[#E5EAF2] bg-white text-[#68758B] hover:border-[#C7D2E5] hover:text-[#101C35]'
                            }`}
                          >
                            <Icon className="h-4 w-4" />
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
                    placeholder="e.g., Wire ref #99201 or cash receipt"
                  />

                  <div className="flex gap-2.5 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setPayTarget(null)}
                      className="h-11 w-28"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      loading={isRecording}
                      className="h-11 flex-1 text-sm font-semibold shadow-sm"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {isFull ? 'Mark as Paid' : 'Record Partial Payment'}
                    </Button>
                  </div>

                  <div className="flex items-center justify-center gap-1.5 border-t border-[#EDF1F7] pt-3 text-[11px] text-[#68758B]">
                    <Lock className="h-3 w-3 text-[#16A36A]" />
                    <span>Recorded with full audit trail & updated balance reconciliation</span>
                  </div>
                </form>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
