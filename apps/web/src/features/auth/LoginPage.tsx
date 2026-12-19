import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { Sparkles } from 'lucide-react';
import { Button, Card, Input } from '@prompttoinvoice/ui';
import { useLoginMutation } from '../../services/endpoints';
import { baseApi } from '../../services/api';
import { setSession } from '../../app/store/store';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [needsMfa, setNeedsMfa] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [login, { isLoading }] = useLoginMutation();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      const res = await login({
        email,
        password,
        ...(needsMfa && totpCode ? { totpCode } : {}),
      }).unwrap();
      dispatch(baseApi.util.resetApiState());
      dispatch(setSession(res));
      navigate('/dashboard');
    } catch (err: any) {
      const code = err?.data?.error?.code;
      if (code === 'MFA_REQUIRED') {
        setNeedsMfa(true);
      } else {
        setErrorMsg(err?.data?.error?.message || 'Invalid email or password');
      }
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
            <h1 className="text-xl font-bold text-[#14243A]">Sign in to PromptToInvoice</h1>
            <p className="text-xs text-[#697586]">AI-Powered Invoicing for the Modern Small Business</p>
          </div>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-lg border border-[#F7C6C6] bg-[#FEF2F2] p-3 text-sm text-[#DC5555]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Work Email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
          />
          <Input
            label="Password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
          {needsMfa && (
            <Input
              label="Authenticator Code (6 digits)"
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value)}
              placeholder="123456"
              maxLength={6}
            />
          )}
          <Button type="submit" loading={isLoading} className="w-full">
            Sign in
          </Button>
        </form>

        <div className="mt-6 flex items-center justify-between text-sm text-[#697586]">
          <Link to="/forgot-password" className="text-[#356AE6] hover:underline">
            Forgot password?
          </Link>
          <span>
            New here?{' '}
            <Link to="/register" className="font-medium text-[#356AE6] hover:underline">
              Create account
            </Link>
          </span>
        </div>
      </Card>
    </div>
  );
}
