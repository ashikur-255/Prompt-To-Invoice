import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Users, Sparkles, CheckCircle2 } from 'lucide-react';
import { Button, Card, Input, Select } from '@prompttoinvoice/ui';
import {
  useCreateBusinessProfileMutation,
  useCreateClientMutation,
} from '../../services/endpoints';

export function OnboardingPage() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [legalName, setLegalName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [defaultCurrency, setDefaultCurrency] = useState<'USD' | 'EUR'>('USD');
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [createBusiness, { isLoading: isCreatingBiz }] = useCreateBusinessProfileMutation();
  const [createClient, { isLoading: isCreatingClient }] = useCreateClientMutation();
  const navigate = useNavigate();

  const handleBusinessSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await createBusiness({
        legalName,
        displayName: displayName || legalName,
        defaultCurrency,
        invoicePrefix: 'INV',
      }).unwrap();
      setStep(2);
    } catch (err: any) {
      setErrorMsg(err?.data?.error?.message || 'Failed to create business profile');
    }
  };

  const handleClientSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await createClient({
        name: clientName,
        email: clientEmail || undefined,
        currency: defaultCurrency,
      }).unwrap();
      setStep(3);
    } catch (err: any) {
      setErrorMsg(err?.data?.error?.message || 'Failed to add client');
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-6">
      <div>
        <h1 className="text-2xl font-bold text-[#14243A]">Workspace Onboarding</h1>
        <p className="text-sm text-[#697586]">Set up your business profile and first client in 2 minutes.</p>
      </div>

      <div className="flex items-center gap-3 text-xs font-semibold">
        <span className={`rounded-full px-3 py-1 ${step >= 1 ? 'bg-[#356AE6] text-white' : 'bg-[#E4E9F0]'}`}>
          1. Business Profile
        </span>
        <span className={`rounded-full px-3 py-1 ${step >= 2 ? 'bg-[#356AE6] text-white' : 'bg-[#E4E9F0]'}`}>
          2. First Client
        </span>
        <span className={`rounded-full px-3 py-1 ${step >= 3 ? 'bg-[#159B69] text-white' : 'bg-[#E4E9F0]'}`}>
          3. Ready
        </span>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-[#F7C6C6] bg-[#FEF2F2] p-3 text-sm text-[#DC5555]">
          {errorMsg}
        </div>
      )}

      {step === 1 && (
        <Card className="p-6">
          <div className="mb-4 flex items-center gap-2 text-[#14243A]">
            <Building2 className="h-5 w-5 text-[#356AE6]" />
            <h2 className="text-base font-semibold">Step 1: Create Your Business Profile</h2>
          </div>
          <form onSubmit={handleBusinessSubmit} className="space-y-4">
            <Input
              label="Legal Business Name"
              required
              value={legalName}
              onChange={(e) => setLegalName(e.target.value)}
              placeholder="Acme Consulting LLC"
            />
            <Input
              label="Display Name (shown on invoices)"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Acme Consulting"
            />
            <Select
              label="Default Currency"
              value={defaultCurrency}
              onChange={(e) => setDefaultCurrency(e.target.value as 'USD' | 'EUR')}
            >
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
            </Select>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setStep(2)}>
                Skip for now
              </Button>
              <Button type="submit" loading={isCreatingBiz}>
                Save & Continue
              </Button>
            </div>
          </form>
        </Card>
      )}

      {step === 2 && (
        <Card className="p-6">
          <div className="mb-4 flex items-center gap-2 text-[#14243A]">
            <Users className="h-5 w-5 text-[#356AE6]" />
            <h2 className="text-base font-semibold">Step 2: Add Your First Client</h2>
          </div>
          <form onSubmit={handleClientSubmit} className="space-y-4">
            <Input
              label="Client Name"
              required
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Sarah Johnson"
            />
            <Input
              label="Client Email"
              type="email"
              value={clientEmail}
              onChange={(e) => setClientEmail(e.target.value)}
              placeholder="sarah@client.com"
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setStep(3)}>
                Skip for now
              </Button>
              <Button type="submit" loading={isCreatingClient}>
                Save & Continue
              </Button>
            </div>
          </form>
        </Card>
      )}

      {step === 3 && (
        <Card className="p-8 text-center space-y-4">
          <CheckCircle2 className="mx-auto h-12 w-12 text-[#159B69]" />
          <h2 className="text-xl font-bold text-[#14243A]">Your Workspace is Ready!</h2>
          <p className="text-sm text-[#697586]">
            Generate your first invoice in seconds by describing your work in natural language.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Button variant="outline" onClick={() => navigate('/dashboard')}>
              Go to Dashboard
            </Button>
            <Button onClick={() => navigate('/ai-invoice')}>
              <Sparkles className="h-4 w-4" />
              Launch AI Invoice Generator
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
