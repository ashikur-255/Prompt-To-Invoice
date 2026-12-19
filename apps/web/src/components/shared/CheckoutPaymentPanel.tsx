import { useState } from 'react';
import {
  CreditCard,
  Building2,
  Lock,
  ShieldCheck,
  Copy,
  Check,
  AlertCircle,
  Wifi,
} from 'lucide-react';
import { Button, Input } from '@prompttoinvoice/ui';

export interface CheckoutSubmission {
  paymentMethod: 'CARD' | 'BANK_TRANSFER';
  cardLast4?: string;
  cardBrand?: string;
  cardholderName?: string;
  billingEmail?: string;
  paymentReference?: string;
}

function detectCardBrand(digits: string): 'Visa' | 'Mastercard' | 'Amex' | 'Discover' | 'Card' {
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'Mastercard';
  if (/^3[47]/.test(digits)) return 'Amex';
  if (/^6(?:011|5)/.test(digits)) return 'Discover';
  return 'Card';
}

function formatCardNumber(val: string): string {
  const digits = val.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatExpiry(val: string): string {
  const digits = val.replace(/\D/g, '').slice(0, 4);
  if (digits.length >= 3) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  return digits;
}

function passesLuhn(digits: string): boolean {
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

function formatPreviewCard(digits: string): string {
  const padded = (digits + '••••••••••••••••').slice(0, 16);
  return padded.replace(/(\S{4})(?=\S)/g, '$1 ');
}

function CopyableField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  return (
    <div className="flex items-center justify-between rounded-lg border border-[#E5EAF2] bg-white px-3 py-2">
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-wide text-[#68758B]">{label}</p>
        <p className="truncate text-sm font-semibold tabular-nums text-[#101C35]">{value}</p>
      </div>
      <button
        type="button"
        onClick={handleCopy}
        className="ml-2 inline-flex shrink-0 items-center gap-1 rounded-md border border-[#E5EAF2] bg-[#F7F9FD] px-2.5 py-1 text-xs font-medium text-[#17243B] hover:bg-[#EEF3FF] hover:text-[#4169F5] transition-colors cursor-pointer"
        aria-label={`Copy ${label}`}
      >
        {copied ? <Check className="h-3.5 w-3.5 text-[#16A36A]" /> : <Copy className="h-3.5 w-3.5" />}
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

const BRAND_COLORS: Record<string, string> = {
  Visa: 'from-[#101C35] via-[#1B2F59] to-[#2B4EA2]',
  Mastercard: 'from-[#172033] via-[#2C2038] to-[#5B253A]',
  Amex: 'from-[#0F3147] via-[#155270] to-[#1D7394]',
  Discover: 'from-[#1F2433] via-[#3A2E2B] to-[#6B4423]',
  Card: 'from-[#101C35] via-[#18294B] to-[#314A82]',
};

export function CheckoutPaymentPanel({
  amountLabel,
  defaultEmail = '',
  submitLabel,
  loading,
  onCancel,
  onSubmit,
}: {
  amountLabel: string;
  defaultEmail?: string;
  submitLabel?: string;
  loading?: boolean;
  onCancel?: () => void;
  onSubmit: (data: CheckoutSubmission) => Promise<void> | void;
}) {
  const [method, setMethod] = useState<'CARD' | 'BANK_TRANSFER'>('CARD');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [cardholderName, setCardholderName] = useState('');
  const [billingEmail, setBillingEmail] = useState(defaultEmail);
  const [country, setCountry] = useState('United States');
  const [postalCode, setPostalCode] = useState('');
  const [bankRef, setBankRef] = useState('');
  const [error, setError] = useState<string | null>(null);

  const digits = cardNumber.replace(/\D/g, '');
  const brand = detectCardBrand(digits);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!billingEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(billingEmail.trim())) {
      setError('Please enter a valid billing email address.');
      return;
    }

    if (method === 'CARD') {
      if (!cardholderName.trim()) {
        setError('Please enter the name on your card.');
        return;
      }
      const isDevMode = !(import.meta as { env?: { PROD?: boolean } }).env?.PROD;
      if (digits.length < 13 || digits.length > 16 || (!isDevMode && !passesLuhn(digits))) {
        setError(
          isDevMode
            ? 'Please enter a 13–16 digit test card number (e.g. 4242 4242 4242 4242).'
            : 'Please enter a valid card number.',
        );
        return;
      }
      const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(expiry);
      if (!match) {
        setError('Please enter a valid expiration date (MM/YY).');
        return;
      }
      const expMonth = Number(match[1]);
      const expYear = 2000 + Number(match[2]);
      const now = new Date();
      if (expYear < now.getFullYear() || (expYear === now.getFullYear() && expMonth < now.getMonth() + 1)) {
        setError('This card appears to be expired. Please check the expiry date.');
        return;
      }
      if (!/^\d{3,4}$/.test(cvc)) {
        setError('Please enter a valid 3 or 4 digit security code (CVC).');
        return;
      }

      try {
        await onSubmit({
          paymentMethod: 'CARD',
          cardLast4: digits.slice(-4),
          cardBrand: brand,
          cardholderName: cardholderName.trim(),
          billingEmail: billingEmail.trim(),
        });
      } catch (err: any) {
        setError(
          err?.data?.error?.message ||
            err?.message ||
            'Payment submission failed. Please review your details and try again.',
        );
      }
    } else {
      if (!bankRef.trim()) {
        setError('Please enter your bank wire / ACH transfer reference ID.');
        return;
      }
      try {
        await onSubmit({
          paymentMethod: 'BANK_TRANSFER',
          paymentReference: bankRef.trim(),
          billingEmail: billingEmail.trim(),
        });
      } catch (err: any) {
        setError(
          err?.data?.error?.message ||
            err?.message ||
            'Could not submit transfer reference. Please try again.',
        );
      }
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Segmented Method Switcher */}
      <div
        className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#E5EAF2] bg-[#F4F6FB] p-1"
        role="tablist"
        aria-label="Payment method"
      >
        <button
          type="button"
          role="tab"
          aria-selected={method === 'CARD'}
          onClick={() => {
            setMethod('CARD');
            setError(null);
          }}
          className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-semibold transition-all cursor-pointer ${
            method === 'CARD'
              ? 'bg-white text-[#101C35] shadow-sm ring-1 ring-[#E5EAF2]'
              : 'text-[#68758B] hover:text-[#101C35]'
          }`}
        >
          <CreditCard className="h-4 w-4 text-[#4169F5]" />
          Credit / Debit Card
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={method === 'BANK_TRANSFER'}
          onClick={() => {
            setMethod('BANK_TRANSFER');
            setError(null);
          }}
          className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-semibold transition-all cursor-pointer ${
            method === 'BANK_TRANSFER'
              ? 'bg-white text-[#101C35] shadow-sm ring-1 ring-[#E5EAF2]'
              : 'text-[#68758B] hover:text-[#101C35]'
          }`}
        >
          <Building2 className="h-4 w-4 text-[#4169F5]" />
          ACH / Wire Transfer
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[#F7C6C6] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#B42318]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC5555]" />
          <span>{error}</span>
        </div>
      )}

      <Input
        label="Billing Email"
        type="email"
        required
        value={billingEmail}
        onChange={(e) => setBillingEmail(e.target.value)}
        placeholder="billing@company.com"
      />

      {method === 'CARD' ? (
        <>
          {/* Live Card Preview */}
          <div
            className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${BRAND_COLORS[brand]} p-4 text-white shadow-md`}
            aria-hidden="true"
          >
            <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/10" />
            <div className="pointer-events-none absolute -bottom-10 left-10 h-28 w-28 rounded-full bg-[#4169F5]/20" />
            <div className="relative flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="h-6 w-9 rounded-md border border-white/30 bg-gradient-to-br from-amber-200/80 to-amber-400/50" />
                <Wifi className="h-4 w-4 rotate-90 text-white/60" />
              </div>
              <span className="rounded-md bg-white/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider">
                {brand}
              </span>
            </div>
            <p className="relative mt-5 font-mono text-base font-semibold tracking-[0.14em] tabular-nums sm:text-lg">
              {formatPreviewCard(digits)}
            </p>
            <div className="relative mt-4 flex items-end justify-between text-[11px]">
              <div>
                <p className="uppercase tracking-wider text-white/60">Cardholder</p>
                <p className="mt-0.5 max-w-[180px] truncate text-xs font-semibold uppercase tracking-wide">
                  {cardholderName.trim() || 'YOUR NAME'}
                </p>
              </div>
              <div className="text-right">
                <p className="uppercase tracking-wider text-white/60">Expires</p>
                <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums">
                  {expiry || 'MM/YY'}
                </p>
              </div>
            </div>
          </div>

          <Input
            label="Cardholder Name"
            required
            value={cardholderName}
            onChange={(e) => setCardholderName(e.target.value)}
            placeholder="Alex Morgan"
          />

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-[#172033]">Card Information</label>
              <div className="flex items-center gap-1">
                {(['Visa', 'Mastercard', 'Amex'] as const).map((b) => (
                  <span
                    key={b}
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase transition-colors ${
                      brand === b
                        ? 'border-[#4169F5] bg-[#EEF3FF] text-[#4169F5]'
                        : 'border-[#E5EAF2] bg-[#F7F9FD] text-[#8592A6]'
                    }`}
                  >
                    {b}
                  </span>
                ))}
              </div>
            </div>
            <div className="overflow-hidden rounded-xl border border-[#DCE3EE] bg-white shadow-xs transition-shadow focus-within:border-[#4169F5] focus-within:ring-2 focus-within:ring-[#4169F5]/20">
              <div className="relative flex items-center border-b border-[#E5EAF2]">
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="cc-number"
                  required
                  value={cardNumber}
                  onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                  placeholder="1234 1234 1234 1234"
                  aria-label="Card number"
                  className="h-11 w-full bg-transparent px-3.5 pr-10 text-sm font-medium tabular-nums text-[#101C35] placeholder:text-[#9AA5B4] focus:outline-none"
                />
                <CreditCard className="pointer-events-none absolute right-3.5 h-4 w-4 text-[#9AA5B4]" />
              </div>
              <div className="grid grid-cols-2 divide-x divide-[#E5EAF2]">
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="cc-exp"
                  required
                  value={expiry}
                  onChange={(e) => setExpiry(formatExpiry(e.target.value))}
                  placeholder="MM / YY"
                  aria-label="Expiration date"
                  className="h-11 bg-transparent px-3.5 text-sm font-medium tabular-nums text-[#101C35] placeholder:text-[#9AA5B4] focus:outline-none"
                />
                <div className="relative flex items-center">
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="cc-csc"
                    required
                    maxLength={4}
                    value={cvc}
                    onChange={(e) => setCvc(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="CVC"
                    aria-label="Security code"
                    className="h-11 w-full bg-transparent px-3.5 pr-9 text-sm font-medium tabular-nums text-[#101C35] placeholder:text-[#9AA5B4] focus:outline-none"
                  />
                  <Lock className="pointer-events-none absolute right-3 h-3.5 w-3.5 text-[#9AA5B4]" />
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#172033]">
                Billing Country
              </label>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#E4E9F0] bg-white px-3 text-sm text-[#172033] focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
              >
                <option value="United States">United States</option>
                <option value="United Kingdom">United Kingdom</option>
                <option value="Germany">Germany</option>
                <option value="France">France</option>
                <option value="Netherlands">Netherlands</option>
                <option value="Canada">Canada</option>
                <option value="Bangladesh">Bangladesh</option>
                <option value="Australia">Australia</option>
              </select>
            </div>
            <Input
              label="ZIP / Postal Code"
              value={postalCode}
              onChange={(e) => setPostalCode(e.target.value)}
              placeholder="10001"
            />
          </div>
        </>
      ) : (
        <div className="space-y-3">
          <div className="rounded-xl border border-[#E5EAF2] bg-[#F7F9FD] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wide text-[#101C35]">
                Wire / ACH Bank Instructions
              </p>
              <span className="rounded-full bg-[#EEF3FF] px-2 py-0.5 text-[10px] font-semibold text-[#4169F5]">
                USD / EUR
              </span>
            </div>
            <CopyableField label="Beneficiary" value="PromptToInvoice Inc." />
            <CopyableField label="Routing / BIC" value="021000021" />
            <CopyableField label="Account Number" value="000482910482" />
            <p className="text-[11px] text-[#68758B]">
              After initiating your transfer, enter the bank reference below so Platform Finance can
              verify and activate your subscription.
            </p>
          </div>
          <Input
            label="Wire / ACH Reference Number"
            required
            value={bankRef}
            onChange={(e) => setBankRef(e.target.value)}
            placeholder="WIRE-884120"
          />
        </div>
      )}

      <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} className="sm:w-32 h-11">
            Cancel
          </Button>
        )}
        <Button type="submit" loading={loading} className="flex-1 h-11 text-sm font-semibold shadow-sm">
          <ShieldCheck className="h-4 w-4" />
          {submitLabel || `Pay ${amountLabel}`}
        </Button>
      </div>

      <div className="flex items-center justify-center gap-2 border-t border-[#EDF1F7] pt-3 text-[11px] text-[#68758B]">
        <Lock className="h-3.5 w-3.5 text-[#16A36A]" />
        <span>
          {!(import.meta as { env?: { PROD?: boolean } }).env?.PROD
            ? 'Development mode · Any 13–16 digit demo card accepted · Never stores full card numbers'
            : '256-bit TLS encryption · Verified payment audit trail · Never stores full card numbers'}
        </span>
      </div>
    </form>
  );
}
