import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Users, Archive, Download, RefreshCw } from 'lucide-react';
import { Card, Button, Input, EmptyState, Skeleton } from '@prompttoinvoice/ui';
import {
  useListClientsQuery,
  useCreateClientMutation,
  useArchiveClientMutation,
} from '../../services/endpoints';

function extractApiError(err: unknown, fallback: string): string {
  const e = err as {
    data?: { error?: { message?: string }; message?: string | string[] };
    error?: string;
    message?: string;
  };
  if (e?.data?.error?.message) return e.data.error.message;
  if (Array.isArray(e?.data?.message)) return e.data.message.join(', ');
  if (typeof e?.data?.message === 'string') return e.data.message;
  if (typeof e?.error === 'string') return e.error;
  if (typeof e?.message === 'string') return e.message;
  return fallback;
}

export function ClientsPage() {
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [currency, setCurrency] = useState<'USD' | 'EUR'>('USD');
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const trimmedSearch = search.trim();
  const {
    data,
    isLoading: isListLoading,
    isError: isListError,
    error: listError,
    refetch,
  } = useListClientsQuery({ search: trimmedSearch || undefined });
  const [createClient, { isLoading }] = useCreateClientMutation();
  const [archiveClient] = useArchiveClientMutation();

  const clients = data?.items ?? [];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setNotice(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError('Client name is required.');
      return;
    }

    try {
      const payload: Record<string, unknown> = {
        name: trimmedName,
        currency,
      };
      if (companyName.trim()) payload.companyName = companyName.trim();
      if (email.trim()) payload.email = email.trim();

      await createClient(payload).unwrap();
      setNotice(`Client "${trimmedName}" added successfully.`);
      setName('');
      setCompanyName('');
      setEmail('');
      setCurrency('USD');
      setShowForm(false);
    } catch (err) {
      setFormError(extractApiError(err, 'Failed to save client. Please check your details and try again.'));
    }
  };

  const handleArchive = async (clientId: string, clientName: string) => {
    setFormError(null);
    setNotice(null);
    try {
      await archiveClient(clientId).unwrap();
      setNotice(`Client "${clientName}" archived.`);
    } catch (err) {
      setFormError(extractApiError(err, 'Failed to archive client.'));
    }
  };

  const handleExportCsv = async () => {
    const orgId = localStorage.getItem('pti_active_org_id') ?? '';
    const res = await fetch('/api/v1/clients/export', {
      credentials: 'include',
      headers: { 'x-organization-id': orgId },
    });
    if (!res.ok) {
      setFormError('Failed to export clients CSV.');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'clients.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#14243A]">Clients</h1>
          <p className="text-sm text-[#697586]">Manage customer billing profiles and terms</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleExportCsv}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button
            onClick={() => {
              setFormError(null);
              setNotice(null);
              setShowForm(!showForm);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Client
          </Button>
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      {formError && !showForm && (
        <div className="rounded-lg border border-[#F7C6C6] bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC5555]">
          {formError}
        </div>
      )}

      {showForm && (
        <Card className="p-6">
          <form onSubmit={handleCreate} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {formError && (
              <div className="sm:col-span-2 rounded-lg border border-[#F7C6C6] bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC5555]">
                {formError}
              </div>
            )}
            <Input
              label="Client Name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Sarah Johnson"
            />
            <Input
              label="Company Name"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="SJ Consulting"
            />
            <Input
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="client@company.com"
            />
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#172033]">Default Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as 'USD' | 'EUR')}
                className="h-10 w-full rounded-lg border border-[#E4E9F0] bg-white px-3 text-sm"
              >
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
              </select>
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setFormError(null);
                  setShowForm(false);
                }}
              >
                Cancel
              </Button>
              <Button type="submit" loading={isLoading}>
                Save Client
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="p-4">
        <Input
          placeholder="Search clients..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </Card>

      {isListLoading ? (
        <Card className="p-6 space-y-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </Card>
      ) : isListError ? (
        <Card className="p-6 flex flex-col items-center justify-center gap-3 text-center">
          <p className="text-sm font-medium text-[#DC5555]">
            {extractApiError(listError, 'Unable to load clients. Please try again.')}
          </p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </Card>
      ) : clients.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No clients yet"
          description="Add your first client to start issuing invoices."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E4E9F0] bg-[#F7F9FC] text-left text-xs uppercase text-[#697586]">
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Company</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Currency</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E9F0]">
                {clients.map((c: any) => (
                  <tr key={c.id} className="hover:bg-[#F7F9FC]">
                    <td className="px-4 py-3 font-medium text-[#356AE6]">
                      <Link to={`/clients/${c.id}`} className="hover:underline">
                        {c.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-[#697586]">{c.companyName || '—'}</td>
                    <td className="px-4 py-3 text-[#697586]">{c.email || '—'}</td>
                    <td className="px-4 py-3">{c.currency}</td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="ghost" onClick={() => handleArchive(c.id, c.name)}>
                        <Archive className="h-3.5 w-3.5" />
                        Archive
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
