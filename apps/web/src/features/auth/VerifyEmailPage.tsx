import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Sparkles } from 'lucide-react';
import { Button, Card, Input } from '@prompttoinvoice/ui';
import { useVerifyEmailMutation } from '../../services/endpoints';

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get('token') ?? '');
  const [verified, setVerified] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [verifyEmail, { isLoading }] = useVerifyEmailMutation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await verifyEmail({ token }).unwrap();
      setVerified(true);
    } catch (err: any) {
      setErrorMsg(err?.data?.error?.message || 'Verification failed');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F9FC] p-4">
      <Card className="w-full max-w-md p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#14243A] text-white">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#14243A]">Verify your email</h1>
            <p className="text-xs text-[#697586]">Confirm your email address to secure your workspace</p>
          </div>
        </div>

        {verified ? (
          <div className="space-y-4 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-[#159B69]" />
            <p className="text-sm font-medium text-[#172033]">Email verified successfully!</p>
            <Link to="/dashboard">
              <Button className="w-full">Go to Dashboard</Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div className="rounded-lg border border-[#F7C6C6] bg-[#FEF2F2] p-3 text-sm text-[#DC5555]">
                {errorMsg}
              </div>
            )}
            <Input
              label="Verification Token"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
            <Button type="submit" loading={isLoading} className="w-full">
              Verify Email
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
