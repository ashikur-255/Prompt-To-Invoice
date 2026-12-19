import { useState } from 'react';
import { Plus, Building2 } from 'lucide-react';
import { Card, Button, Input, Badge, EmptyState } from '@prompttoinvoice/ui';
import {
  useListBusinessProfilesQuery,
  useCreateBusinessProfileMutation,
} from '../../services/endpoints';

export function BusinessProfilesPage() {
  const { data: profiles = [] } = useListBusinessProfilesQuery();
  const [createProfile, { isLoading }] = useCreateBusinessProfileMutation();

  const [showForm, setShowForm] = useState(false);
  const [legalName, setLegalName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [invoicePrefix, setInvoicePrefix] = useState('INV');
  const [defaultCurrency, setDefaultCurrency] = useState<'USD' | 'EUR'>('USD');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNotice(null);
    try {
      const payload: Record<string, unknown> = {
        legalName: legalName.trim(),
        displayName: displayName.trim(),
        invoicePrefix: invoicePrefix.trim().toUpperCase(),
        defaultCurrency,
      };
      if (email.trim()) payload.email = email.trim();

      await createProfile(payload).unwrap();
      setNotice(`Business profile "${displayName.trim()}" created successfully.`);
      setLegalName('');
      setDisplayName('');
      setEmail('');
      setShowForm(false);
    } catch (err: any) {
      setErrorMsg(err?.data?.error?.message || 'Failed to create business profile');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#14243A]">Business Profiles</h1>
          <p className="text-sm text-[#697586]">Configure sender identities, prefixes, and tax IDs</p>
        </div>
        <Button onClick={() => setShowForm(!showForm)}>
          <Plus className="h-4 w-4" />
          New Business Profile
        </Button>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg border border-[#F7C6C6] bg-[#FEF2F2] p-3 text-sm text-[#DC5555]">
          {errorMsg}
        </div>
      )}

      {showForm && (
        <Card className="p-6">
          <form onSubmit={handleCreate} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Legal Business Name"
              required
              value={legalName}
              onChange={(e) => setLegalName(e.target.value)}
            />
            <Input
              label="Display Name"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
            <Input
              label="Business Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              label="Invoice Prefix"
              required
              value={invoicePrefix}
              onChange={(e) => setInvoicePrefix(e.target.value)}
            />
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#172033]">Default Currency</label>
              <select
                value={defaultCurrency}
                onChange={(e) => setDefaultCurrency(e.target.value as 'USD' | 'EUR')}
                className="h-10 w-full rounded-lg border border-[#E4E9F0] bg-white px-3 text-sm"
              >
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
              </select>
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={isLoading}>
                Save Profile
              </Button>
            </div>
          </form>
        </Card>
      )}

      {profiles.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-6 w-6" />}
          title="No business profiles"
          description="Create a business profile to start issuing branded invoices."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {profiles.map((p: any) => (
            <Card key={p.id} className="p-5 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-[#14243A]">{p.displayName}</h3>
                <Badge variant="info">{p.defaultCurrency}</Badge>
              </div>
              <p className="text-xs text-[#697586]">{p.legalName}</p>
              <p className="text-xs text-[#697586]">
                Prefix: <strong>{p.invoicePrefix}</strong> · Next #: {p.numberSequence?.nextNumber ?? 1}
              </p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
