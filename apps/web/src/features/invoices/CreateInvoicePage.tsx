import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { Card, Button, Input, Select } from '@prompttoinvoice/ui';
import { calculateInvoice, formatCurrency } from '@prompttoinvoice/invoice-engine';
import type { SupportedCurrency } from '@prompttoinvoice/config';
import {
  useCreateInvoiceMutation,
  useListBusinessProfilesQuery,
  useListClientsQuery,
} from '../../services/endpoints';

export function CreateInvoicePage() {
  const navigate = useNavigate();
  const { data: businesses = [] } = useListBusinessProfilesQuery();
  const { data: clientsData } = useListClientsQuery({});
  const [createInvoice, { isLoading }] = useCreateInvoiceMutation();

  const [businessProfileId, setBusinessProfileId] = useState('');
  const [clientId, setClientId] = useState('');
  const [currency, setCurrency] = useState<SupportedCurrency>('USD');
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(
    new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  );
  const [items, setItems] = useState([
    { description: '', quantity: '1', unit: 'hours', unitPrice: '100' },
  ]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeBizId = businessProfileId || businesses[0]?.id || '';
  const activeClientId = clientId || clientsData?.items?.[0]?.id || '';

  const preview = useMemo(() => {
    try {
      return calculateInvoice({
        currency,
        items: items.map((i) => ({
          description: i.description || 'Item',
          quantity: i.quantity || '0',
          unit: i.unit || 'unit',
          unitPrice: i.unitPrice || '0',
        })),
      });
    } catch {
      return null;
    }
  }, [currency, items]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!activeBizId || !activeClientId) {
      setErrorMsg('Please select both a business profile and a client.');
      return;
    }
    try {
      const created = await createInvoice({
        businessProfileId: activeBizId,
        clientId: activeClientId,
        currency,
        issueDate,
        dueDate,
        items,
      }).unwrap();
      navigate(`/invoices/${created.id}`);
    } catch (err: any) {
      setErrorMsg(err?.data?.error?.message || 'Failed to create invoice');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#14243A]">Create Invoice</h1>
        <p className="text-sm text-[#697586]">Manual draft creation with deterministic totals</p>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-[#F7C6C6] bg-[#FEF2F2] p-3 text-sm text-[#DC5555]">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card className="p-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label="Business Profile"
            value={activeBizId}
            onChange={(e) => setBusinessProfileId(e.target.value)}
          >
            <option value="">Select profile...</option>
            {businesses.map((b: any) => (
              <option key={b.id} value={b.id}>
                {b.displayName}
              </option>
            ))}
          </Select>

          <Select
            label="Client"
            value={activeClientId}
            onChange={(e) => setClientId(e.target.value)}
          >
            <option value="">Select client...</option>
            {(clientsData?.items ?? []).map((c: any) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>

          <Select
            label="Currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as SupportedCurrency)}
          >
            <option value="USD">USD ($)</option>
            <option value="EUR">EUR (€)</option>
          </Select>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Issue Date"
              type="date"
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              required
            />
            <Input
              label="Due Date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              required
            />
          </div>
        </Card>

        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#14243A]">Line Items</h2>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() =>
                setItems([...items, { description: '', quantity: '1', unit: 'unit', unitPrice: '0' }])
              }
            >
              <Plus className="h-4 w-4" />
              Add Item
            </Button>
          </div>

          {items.map((item, idx) => (
            <div key={idx} className="grid grid-cols-12 gap-3 items-end">
              <div className="col-span-5">
                <Input
                  label={idx === 0 ? 'Description' : undefined}
                  required
                  value={item.description}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx].description = e.target.value;
                    setItems(next);
                  }}
                />
              </div>
              <div className="col-span-2">
                <Input
                  label={idx === 0 ? 'Qty' : undefined}
                  required
                  value={item.quantity}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx].quantity = e.target.value;
                    setItems(next);
                  }}
                />
              </div>
              <div className="col-span-2">
                <Input
                  label={idx === 0 ? 'Unit' : undefined}
                  value={item.unit}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx].unit = e.target.value;
                    setItems(next);
                  }}
                />
              </div>
              <div className="col-span-2">
                <Input
                  label={idx === 0 ? 'Unit Price' : undefined}
                  required
                  value={item.unitPrice}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx].unitPrice = e.target.value;
                    setItems(next);
                  }}
                />
              </div>
              <div className="col-span-1">
                {items.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setItems(items.filter((_, i) => i !== idx))}
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-4 w-4 text-[#DC5555]" />
                  </Button>
                )}
              </div>
            </div>
          ))}

          {preview && (
            <div className="border-t border-[#E4E9F0] pt-4 text-right text-lg font-bold text-[#14243A]">
              Total: <span className="tabular-nums">{formatCurrency(preview.total, currency)}</span>
            </div>
          )}
        </Card>

        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => navigate('/invoices')}>
            Cancel
          </Button>
          <Button type="submit" loading={isLoading}>
            Save Draft Invoice
          </Button>
        </div>
      </form>
    </div>
  );
}
