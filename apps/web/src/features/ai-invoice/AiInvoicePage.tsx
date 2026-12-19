import { useMemo, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Sparkles,
  Send,
  CheckCircle2,
  AlertCircle,
  Save,
  Building2,
  User,
  Plus,
  Trash2,
  RotateCcw,
  Calendar,
  PencilLine,
  Eye,
  ShieldCheck,
} from 'lucide-react';
import { Button, Card, Textarea, Badge, Input } from '@prompttoinvoice/ui';
import { calculateInvoice, formatCurrency } from '@prompttoinvoice/invoice-engine';
import type { SupportedCurrency } from '@prompttoinvoice/config';
import {
  useGenerateAiInvoiceMutation,
  useListBusinessProfilesQuery,
  useListClientsQuery,
  useCreateInvoiceMutation,
  useIssueInvoiceMutation,
} from '../../services/endpoints';

interface DraftLineItem {
  description: string;
  quantity: string;
  unit: string;
  unitPrice: string;
}

const EXAMPLE_PROMPTS = [
  {
    label: 'SEO & Content',
    text: 'Create an invoice for Sarah Johnson. I completed 20 hours of SEO consulting at $50 per hour and wrote 5 blog articles at $100 each. Apply a 5% discount. Payment is due in 15 days.',
  },
  {
    label: 'Web Design Sprint',
    text: 'Invoice Northstar Labs for 1 UI/UX Design System at $2,400 and 12 hours of frontend implementation at $95 per hour. Add 8% tax. Due in 30 days.',
  },
  {
    label: 'EUR Retainer',
    text: 'Create a EUR invoice for Atelier Berlin. Monthly product strategy retainer: 1 month at €1,800 and 4 advisory calls at €150 each. Payment due in 14 days.',
  },
];

export function AiInvoicePage() {
  const [prompt, setPrompt] = useState(EXAMPLE_PROMPTS[0].text);
  const [selectedBusinessId, setSelectedBusinessId] = useState('');
  const [selectedClientId, setSelectedClientId] = useState('');
  const [userPickedClient, setUserPickedClient] = useState(false);

  const [aiResult, setAiResult] = useState<any>(null);
  const [items, setItems] = useState<DraftLineItem[]>([]);
  const [currency, setCurrency] = useState<SupportedCurrency>('USD');
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 15);
    return d.toISOString().slice(0, 10);
  });
  const [discountType, setDiscountType] = useState<'NONE' | 'PERCENTAGE' | 'FIXED'>('NONE');
  const [discountValue, setDiscountValue] = useState('');
  const [taxRate, setTaxRate] = useState('');
  const [taxLabel, setTaxLabel] = useState('Tax');
  const [notes, setNotes] = useState('');
  const [editMode, setEditMode] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const navigate = useNavigate();
  const { data: businesses = [] } = useListBusinessProfilesQuery();
  const { data: clientsData } = useListClientsQuery({});
  const clients = clientsData?.items ?? [];

  const [generateAi, { isLoading: isGenerating }] = useGenerateAiInvoiceMutation();
  const [createInvoice, { isLoading: isSaving }] = useCreateInvoiceMutation();
  const [issueInvoice] = useIssueInvoiceMutation();

  const businessId = selectedBusinessId || businesses[0]?.id || '';
  const clientId = selectedClientId || aiResult?.matchedClient?.id || clients[0]?.id || '';

  const activeBusiness = businesses.find((b: any) => b.id === businessId) ?? null;
  const activeClient = clients.find((c: any) => c.id === clientId) ?? null;

  const previewInvoiceNumber = useMemo(() => {
    if (!activeBusiness) return 'DRAFT-0001';
    const seq = activeBusiness.numberSequence;
    const prefix = seq?.prefix || activeBusiness.invoicePrefix || 'INV';
    const num = String(seq?.nextNumber ?? 1).padStart(seq?.padding ?? 4, '0');
    return `${prefix}-${num}`;
  }, [activeBusiness]);

  const liveCalculation = useMemo(() => {
    const validItems = items.filter(
      (i) => i.description.trim() && Number(i.quantity) > 0 && Number(i.unitPrice) >= 0,
    );
    if (validItems.length === 0) return null;
    try {
      return calculateInvoice({
        currency,
        items: validItems.map((i) => ({
          description: i.description,
          quantity: i.quantity || '1',
          unit: i.unit || 'unit',
          unitPrice: i.unitPrice || '0',
        })),
        discountType: discountType !== 'NONE' && Number(discountValue) > 0 ? discountType : undefined,
        discountValue: discountType !== 'NONE' && Number(discountValue) > 0 ? discountValue : undefined,
        taxMode: aiResult?.extracted?.taxMode ?? 'EXCLUSIVE',
        invoiceTaxes:
          taxRate && Number(taxRate) > 0 ? [{ label: taxLabel || 'Tax', rate: taxRate }] : [],
      });
    } catch {
      return aiResult?.calculation ?? null;
    }
  }, [items, currency, discountType, discountValue, taxRate, taxLabel, aiResult]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) {
      setErrorMsg('Please describe the work you want to invoice.');
      return;
    }
    setErrorMsg(null);
    try {
      const currentDraft =
        items.length > 0
          ? {
              clientName: activeClient?.name,
              currency,
              items,
              discountType: discountType !== 'NONE' ? discountType : undefined,
              discountValue: discountType !== 'NONE' ? discountValue : undefined,
              taxRate: taxRate || undefined,
              taxLabel: taxLabel || undefined,
            }
          : undefined;

      const res = await generateAi({
        prompt: prompt.trim(),
        ...(currentDraft ? { currentDraft } : {}),
      }).unwrap();

      setAiResult(res);
      setItems(
        (res.extracted.items ?? []).map((it: any) => ({
          description: String(it.description ?? ''),
          quantity: String(it.quantity ?? '1'),
          unit: String(it.unit ?? 'unit'),
          unitPrice: String(it.unitPrice ?? '0'),
        })),
      );
      setCurrency((res.extracted.currency || activeClient?.currency || activeBusiness?.defaultCurrency || 'USD') as SupportedCurrency);
      if (res.issueDate) setIssueDate(res.issueDate);
      if (res.dueDate) setDueDate(res.dueDate);
      if (res.extracted.discountType && res.extracted.discountValue) {
        setDiscountType(res.extracted.discountType);
        setDiscountValue(String(res.extracted.discountValue));
      } else {
        setDiscountType('NONE');
        setDiscountValue('');
      }
      if (res.extracted.taxRate && Number(res.extracted.taxRate) > 0) {
        setTaxRate(String(res.extracted.taxRate));
        setTaxLabel(res.extracted.taxLabel || 'Tax');
      } else {
        setTaxRate('');
      }
      if (res.extracted.notes) {
        setNotes(res.extracted.notes);
      }

      // Respect manual client selection if user already picked one explicitly.
      if (!userPickedClient && res.matchedClient?.id) {
        setSelectedClientId(res.matchedClient.id);
      }

      setHistory((prev) => [prompt.trim(), ...prev].slice(0, 4));
      setEditMode(false);
    } catch (err: any) {
      setErrorMsg(err?.data?.error?.message || 'Failed to extract invoice details from prompt.');
    }
  };

  const handleReset = () => {
    setAiResult(null);
    setItems([]);
    setDiscountType('NONE');
    setDiscountValue('');
    setTaxRate('');
    setNotes('');
    setEditMode(false);
    setUserPickedClient(false);
    setErrorMsg(null);
  };

  const updateItem = (idx: number, field: keyof DraftLineItem, value: string) => {
    setItems((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)));
  };

  const addItem = () => {
    setItems((prev) => [...prev, { description: 'New service item', quantity: '1', unit: 'unit', unitPrice: '100' }]);
  };

  const removeItem = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async (shouldIssue: boolean) => {
    if (!businessId || !clientId) {
      setErrorMsg('Please select both a Business Profile and a Client before saving.');
      return;
    }
    const validItems = items.filter((i) => i.description.trim() && Number(i.quantity) > 0);
    if (validItems.length === 0) {
      setErrorMsg('Add at least one valid line item before saving the invoice.');
      return;
    }
    setErrorMsg(null);
    try {
      const created = await createInvoice({
        businessProfileId: businessId,
        clientId,
        currency,
        issueDate,
        dueDate,
        ...(discountType !== 'NONE' && Number(discountValue) > 0
          ? { discountType, discountValue }
          : {}),
        taxMode: aiResult?.extracted?.taxMode || 'EXCLUSIVE',
        ...(taxRate && Number(taxRate) > 0
          ? { invoiceTaxRate: taxRate, invoiceTaxLabel: taxLabel || 'Tax' }
          : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        items: validItems.map((i) => ({
          description: i.description.trim(),
          quantity: i.quantity,
          unit: i.unit || 'unit',
          unitPrice: i.unitPrice,
        })),
      }).unwrap();

      if (shouldIssue) {
        await issueInvoice(created.id).unwrap();
      }
      navigate(`/invoices/${created.id}`);
    } catch (err: any) {
      setErrorMsg(err?.data?.error?.message || 'Failed to save invoice.');
    }
  };

  const displayBillToName =
    activeClient?.name || aiResult?.extracted?.clientName || 'Unassigned Client';
  const hasDraft = Boolean(aiResult || items.length > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-[#14243A]">AI Invoice Generator</h1>
            <Badge variant="info">Deterministic Engine</Badge>
          </div>
          <p className="mt-1 text-sm text-[#697586]">
            Describe your work in plain English. Switch Business Profile or Client anytime and watch
            the live invoice update immediately.
          </p>
        </div>
        {hasDraft && (
          <Button variant="outline" size="sm" onClick={handleReset}>
            <RotateCcw className="h-3.5 w-3.5" />
            New Draft
          </Button>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-[#F7C6C6] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B42318]"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-[#DC5555]" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left Panel: Prompt & Entity Selectors */}
        <div className="space-y-4 xl:col-span-5">
          <Card className="p-6 space-y-5">
            <form onSubmit={handleGenerate} className="space-y-5">
              {/* Step 1: Sender & Client */}
              <div className="space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#697586]">
                  1. Sender & Recipient
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="ai-business-select"
                      className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#172033]"
                    >
                      <Building2 className="h-3.5 w-3.5 text-[#356AE6]" />
                      Business Profile (From)
                    </label>
                    <select
                      id="ai-business-select"
                      value={businessId}
                      onChange={(e) => setSelectedBusinessId(e.target.value)}
                      className="h-10 w-full rounded-lg border border-[#DCE3EE] bg-white px-3 text-sm font-medium text-[#14243A] focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                    >
                      <option value="">Select profile...</option>
                      {businesses.map((b: any) => (
                        <option key={b.id} value={b.id}>
                          {b.displayName}
                        </option>
                      ))}
                    </select>
                    {businesses.length === 0 && (
                      <Link
                        to="/businesses"
                        className="mt-1 inline-block text-[11px] font-medium text-[#356AE6] hover:underline"
                      >
                        + Create a Business Profile
                      </Link>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="ai-client-select"
                      className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#172033]"
                    >
                      <User className="h-3.5 w-3.5 text-[#356AE6]" />
                      Client (Bill To)
                    </label>
                    <select
                      id="ai-client-select"
                      value={clientId}
                      onChange={(e) => {
                        setSelectedClientId(e.target.value);
                        setUserPickedClient(true);
                      }}
                      className="h-10 w-full rounded-lg border border-[#DCE3EE] bg-white px-3 text-sm font-medium text-[#14243A] focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                    >
                      <option value="">Select client...</option>
                      {clients.map((c: any) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                          {c.companyName ? ` — ${c.companyName}` : ''}
                        </option>
                      ))}
                    </select>
                    {clients.length === 0 && (
                      <Link
                        to="/clients"
                        className="mt-1 inline-block text-[11px] font-medium text-[#356AE6] hover:underline"
                      >
                        + Add your first Client
                      </Link>
                    )}
                  </div>
                </div>
              </div>

              {/* Step 2: Prompt Input */}
              <div className="space-y-2.5 border-t border-[#EDF1F7] pt-4">
                <div className="flex items-center justify-between">
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#697586]">
                    <Sparkles className="h-3.5 w-3.5 text-[#356AE6]" />
                    2. Describe Your Work
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {EXAMPLE_PROMPTS.map((ex) => (
                    <button
                      key={ex.label}
                      type="button"
                      onClick={() => setPrompt(ex.text)}
                      className="rounded-full border border-[#DCE3EE] bg-[#F7F9FC] px-2.5 py-1 text-[11px] font-medium text-[#475467] transition-colors hover:border-[#356AE6] hover:bg-[#EAF1FF] hover:text-[#356AE6] cursor-pointer"
                    >
                      {ex.label}
                    </button>
                  ))}
                </div>

                <Textarea
                  rows={5}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="e.g., Create an invoice for 12 hours of UX design at $120/hr, add 10% tax, due in 30 days..."
                />
              </div>

              <Button type="submit" loading={isGenerating} size="lg" className="w-full">
                <Send className="h-4 w-4" />
                {hasDraft ? 'Refine Invoice Draft' : 'Generate Invoice'}
              </Button>
            </form>

            {aiResult?.extracted?.clarificationQuestions?.length > 0 && (
              <div className="rounded-xl border border-[#F7DFB5] bg-[#FFF8EB] p-3.5 text-xs text-[#9A6008]">
                <p className="mb-1 font-semibold">Clarification suggested:</p>
                <ul className="list-disc space-y-1 pl-4">
                  {aiResult.extracted.clarificationQuestions.map((q: string, idx: number) => (
                    <li key={idx}>{q}</li>
                  ))}
                </ul>
              </div>
            )}
          </Card>

          {/* Prompt history */}
          {history.length > 0 && (
            <Card className="p-4">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#697586]">
                Recent Prompts
              </p>
              <ul className="space-y-1.5">
                {history.map((h, i) => (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={() => setPrompt(h)}
                      className="w-full truncate rounded-lg border border-transparent px-2.5 py-1.5 text-left text-xs text-[#475467] hover:border-[#E4E9F0] hover:bg-[#F7F9FC] cursor-pointer"
                    >
                      {h}
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        {/* Right Panel: Live Interactive Invoice Document Preview */}
        <div className="xl:col-span-7">
          {!hasDraft ? (
            <Card className="flex h-full min-h-[460px] flex-col items-center justify-center p-10 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF1FF] text-[#356AE6]">
                <Sparkles className="h-7 w-7" />
              </div>
              <h3 className="text-lg font-bold text-[#14243A]">Live Invoice Preview</h3>
              <p className="mt-1.5 max-w-md text-sm text-[#697586]">
                Select your Business Profile and Client on the left, describe your work, and click{' '}
                <strong>Generate Invoice</strong> to preview an editable, accurately calculated
                invoice.
              </p>
              {(activeBusiness || activeClient) && (
                <div className="mt-6 grid w-full max-w-md grid-cols-2 gap-3 text-left">
                  <div className="rounded-xl border border-[#E4E9F0] bg-[#F7F9FC] p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#697586]">
                      From
                    </p>
                    <p className="mt-1 truncate text-sm font-semibold text-[#14243A]">
                      {activeBusiness?.displayName || 'Not selected'}
                    </p>
                    <p className="truncate text-xs text-[#697586]">
                      Next #: {previewInvoiceNumber}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E4E9F0] bg-[#F7F9FC] p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#697586]">
                      Bill To
                    </p>
                    <p className="mt-1 truncate text-sm font-semibold text-[#14243A]">
                      {activeClient?.name || 'Not selected'}
                    </p>
                    <p className="truncate text-xs text-[#697586]">
                      {activeClient?.companyName || activeClient?.email || '—'}
                    </p>
                  </div>
                </div>
              )}
            </Card>
          ) : (
            <div className="rounded-2xl border border-[#DCE3EE] bg-[#F3F6FB] p-3 sm:p-5 space-y-4">
              {/* Preview Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2">
                  <Badge variant="info">
                    <Sparkles className="mr-1 h-3 w-3" />
                    {aiResult?.model ? `AI · ${aiResult.model}` : 'Draft Preview'}
                  </Badge>
                  <span className="inline-flex items-center gap-1 text-xs text-[#159B69] font-medium">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Exact decimal math
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setEditMode(!editMode)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE3EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#14243A] shadow-xs hover:bg-[#EAF1FF] hover:text-[#356AE6] transition-colors cursor-pointer"
                >
                  {editMode ? (
                    <>
                      <Eye className="h-3.5 w-3.5" /> Done Editing
                    </>
                  ) : (
                    <>
                      <PencilLine className="h-3.5 w-3.5" /> Edit Line Items & Terms
                    </>
                  )}
                </button>
              </div>

              {/* Crisp Paper Invoice Sheet */}
              <div className="overflow-hidden rounded-xl border border-[#E4E9F0] bg-white shadow-sm">
                <div className="h-1.5 w-full bg-[#101C35]" />

                <div className="p-6 sm:p-8 space-y-7">
                  {/* Top Header: From Business Profile & Invoice Meta */}
                  <div className="flex flex-col justify-between gap-6 border-b border-[#E4E9F0] pb-6 sm:flex-row">
                    <div className="space-y-1">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#356AE6]">
                        From
                      </p>
                      <h2 className="text-xl font-extrabold text-[#101C35]">
                        {activeBusiness?.displayName || 'Select Business Profile'}
                      </h2>
                      {activeBusiness?.legalName &&
                        activeBusiness.legalName !== activeBusiness.displayName && (
                          <p className="text-xs font-medium text-[#475467]">
                            {activeBusiness.legalName}
                          </p>
                        )}
                      {activeBusiness?.email && (
                        <p className="text-xs text-[#697586]">{activeBusiness.email}</p>
                      )}
                      {activeBusiness?.addressLine1 && (
                        <p className="text-xs text-[#697586]">
                          {activeBusiness.addressLine1}
                          {activeBusiness.city ? `, ${activeBusiness.city}` : ''}
                        </p>
                      )}
                    </div>

                    <div className="sm:text-right space-y-1.5">
                      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#697586]">
                        Invoice
                      </p>
                      <p className="text-lg font-extrabold tabular-nums text-[#101C35]">
                        {previewInvoiceNumber}
                      </p>
                      <div className="inline-flex items-center gap-2 text-xs text-[#697586]">
                        <Calendar className="h-3.5 w-3.5" />
                        <span>
                          Issue {issueDate} · Due {dueDate}
                        </span>
                      </div>
                      <div>
                        <span className="inline-block rounded-md bg-[#F2F5FA] px-2 py-0.5 text-[11px] font-bold text-[#14243A]">
                          Currency: {currency}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Bill To Section (LIVE synced to selected Client!) */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-[#EDF1F7] bg-[#F9FBFD] p-4">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#697586]">
                        Bill To
                      </p>
                      <p className="mt-1.5 text-base font-bold text-[#101C35]">
                        {displayBillToName}
                      </p>
                      {activeClient?.companyName && (
                        <p className="text-xs font-medium text-[#475467]">
                          {activeClient.companyName}
                        </p>
                      )}
                      {activeClient?.email && (
                        <p className="text-xs text-[#697586]">{activeClient.email}</p>
                      )}
                    </div>

                    {editMode ? (
                      <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-[#EDF1F7] bg-[#F9FBFD] p-4">
                        <Input
                          label="Issue Date"
                          type="date"
                          value={issueDate}
                          onChange={(e) => setIssueDate(e.target.value)}
                        />
                        <Input
                          label="Due Date"
                          type="date"
                          value={dueDate}
                          onChange={(e) => setDueDate(e.target.value)}
                        />
                        <div>
                          <label className="mb-1 block text-xs font-medium text-[#172033]">
                            Currency
                          </label>
                          <select
                            value={currency}
                            onChange={(e) => setCurrency(e.target.value as SupportedCurrency)}
                            className="h-10 w-full rounded-lg border border-[#E4E9F0] bg-white px-2.5 text-sm"
                          >
                            <option value="USD">USD ($)</option>
                            <option value="EUR">EUR (€)</option>
                          </select>
                        </div>
                        <Input
                          label="Tax Rate (%)"
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="0"
                          value={taxRate}
                          onChange={(e) => setTaxRate(e.target.value)}
                        />
                      </div>
                    ) : (
                      <div className="rounded-xl border border-[#EDF1F7] bg-[#F9FBFD] p-4 flex flex-col justify-between">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#697586]">
                          Payment Terms
                        </p>
                        <p className="mt-1 text-sm font-semibold text-[#101C35]">
                          Due on {dueDate}
                        </p>
                        <p className="text-xs text-[#697586]">
                          {activeClient?.paymentTermsDays
                            ? `Net ${activeClient.paymentTermsDays} days`
                            : 'Standard terms'}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Line Items Table */}
                  {editMode ? (
                    <div className="space-y-2.5">
                      {items.map((item, idx) => (
                        <div
                          key={idx}
                          className="grid grid-cols-12 items-end gap-2 rounded-lg border border-[#E4E9F0] bg-[#F9FBFD] p-2.5"
                        >
                          <div className="col-span-12 sm:col-span-5">
                            <Input
                              label="Description"
                              value={item.description}
                              onChange={(e) => updateItem(idx, 'description', e.target.value)}
                            />
                          </div>
                          <div className="col-span-4 sm:col-span-2">
                            <Input
                              label="Qty"
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.quantity}
                              onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                            />
                          </div>
                          <div className="col-span-3 sm:col-span-2">
                            <Input
                              label="Unit"
                              value={item.unit}
                              onChange={(e) => updateItem(idx, 'unit', e.target.value)}
                            />
                          </div>
                          <div className="col-span-4 sm:col-span-2">
                            <Input
                              label="Price"
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.unitPrice}
                              onChange={(e) => updateItem(idx, 'unitPrice', e.target.value)}
                            />
                          </div>
                          <div className="col-span-1 flex justify-end pb-1">
                            <button
                              type="button"
                              onClick={() => removeItem(idx)}
                              className="rounded-lg p-2 text-[#DC5555] hover:bg-[#FEF2F2] cursor-pointer"
                              aria-label="Remove item"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <Button type="button" variant="outline" size="sm" onClick={addItem}>
                          <Plus className="h-3.5 w-3.5" /> Add Line Item
                        </Button>
                        <div className="flex items-center gap-2">
                          <select
                            value={discountType}
                            onChange={(e) =>
                              setDiscountType(e.target.value as 'NONE' | 'PERCENTAGE' | 'FIXED')
                            }
                            className="h-8 rounded-lg border border-[#E4E9F0] bg-white px-2 text-xs"
                          >
                            <option value="NONE">No Discount</option>
                            <option value="PERCENTAGE">Discount %</option>
                            <option value="FIXED">Fixed Discount</option>
                          </select>
                          {discountType !== 'NONE' && (
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={discountValue}
                              onChange={(e) => setDiscountValue(e.target.value)}
                              placeholder="0"
                              className="h-8 w-20 rounded-lg border border-[#E4E9F0] px-2 text-xs tabular-nums"
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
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
                          {liveCalculation?.items?.map((item: any, idx: number) => (
                            <tr key={idx}>
                              <td className="py-3 font-medium text-[#101C35]">
                                {item.description}
                              </td>
                              <td className="py-3 text-right tabular-nums text-[#697586]">
                                {item.quantity} {item.unit}
                              </td>
                              <td className="py-3 text-right tabular-nums text-[#475467]">
                                {formatCurrency(item.unitPrice, currency)}
                              </td>
                              <td className="py-3 text-right font-semibold tabular-nums text-[#101C35]">
                                {formatCurrency(item.totalAmount, currency)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Authoritative Totals */}
                  {liveCalculation && (
                    <div className="flex flex-col justify-between gap-4 border-t border-[#E4E9F0] pt-5 sm:flex-row sm:items-end">
                      <div className="w-full sm:max-w-xs">
                        {editMode ? (
                          <Textarea
                            label="Notes / Payment Instructions"
                            rows={2}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Thank you for your business!"
                          />
                        ) : (
                          notes && (
                            <div className="text-xs text-[#697586]">
                              <p className="font-semibold text-[#172033]">Notes</p>
                              <p className="mt-0.5">{notes}</p>
                            </div>
                          )
                        )}
                      </div>

                      <div className="w-full sm:max-w-xs space-y-2 text-sm">
                        <div className="flex justify-between text-[#697586]">
                          <span>Subtotal</span>
                          <span className="tabular-nums font-medium">
                            {formatCurrency(liveCalculation.subtotal, currency)}
                          </span>
                        </div>
                        {Number(liveCalculation.totalDiscount) > 0 && (
                          <div className="flex justify-between text-[#159B69]">
                            <span>
                              Discount
                              {discountType === 'PERCENTAGE' && discountValue
                                ? ` (${discountValue}%)`
                                : ''}
                            </span>
                            <span className="tabular-nums font-medium">
                              -{formatCurrency(liveCalculation.totalDiscount, currency)}
                            </span>
                          </div>
                        )}
                        {Number(liveCalculation.taxTotal) > 0 && (
                          <div className="flex justify-between text-[#697586]">
                            <span>
                              {taxLabel || 'Tax'} {taxRate ? `(${taxRate}%)` : ''}
                            </span>
                            <span className="tabular-nums font-medium">
                              {formatCurrency(liveCalculation.taxTotal, currency)}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between border-t border-[#101C35]/15 pt-2.5 text-lg font-extrabold text-[#101C35]">
                          <span>Total Due</span>
                          <span className="tabular-nums text-[#356AE6]">
                            {formatCurrency(liveCalculation.total, currency)}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Action Bar */}
              <div className="flex flex-wrap items-center justify-end gap-3 px-1 pt-1">
                <Button variant="outline" loading={isSaving} onClick={() => handleSave(false)}>
                  <Save className="h-4 w-4" />
                  Save as Draft
                </Button>
                <Button variant="primary" loading={isSaving} onClick={() => handleSave(true)}>
                  <CheckCircle2 className="h-4 w-4" />
                  Approve & Issue Invoice
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
