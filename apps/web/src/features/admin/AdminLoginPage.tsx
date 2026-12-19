import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { ShieldAlert, Lock, ArrowRight } from 'lucide-react';
import { Button, Input } from '@prompttoinvoice/ui';
import { useLoginMutation, useLogoutMutation } from '../../services/endpoints';
import { baseApi } from '../../services/api';
import { clearSession, setSession } from '../../app/store/store';

export function AdminLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [needsMfa, setNeedsMfa] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [login, { isLoading }] = useLoginMutation();
  const [logout] = useLogoutMutation();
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

      if (!res.user.isPlatformAdmin) {
        await logout().unwrap().catch(() => {});
        dispatch(clearSession());
        setErrorMsg('Access denied. Platform Super Admin privileges are required.');
        return;
      }

      dispatch(baseApi.util.resetApiState());
      dispatch(setSession(res));
      navigate('/admin');
    } catch (err: any) {
      const code = err?.data?.error?.code;
      if (code === 'MFA_REQUIRED') {
        setNeedsMfa(true);
      } else {
        setErrorMsg(err?.data?.error?.message || 'Invalid Super Admin credentials');
      }
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#101C35] p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white p-8 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#101C35] text-[#4169F5]">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#4169F5]">
              Central Control Plane
            </span>
            <h1 className="text-xl font-bold text-[#101C35]">Super Admin Portal</h1>
          </div>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-lg border border-[#F7C6C6] bg-[#FEF2F2] p-3 text-sm text-[#DC5555]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Super Admin Email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="superadmin@prompttoinvoice.com"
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
            <Lock className="h-4 w-4" />
            Sign In to Super Admin Console
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>

        <div className="mt-6 flex items-center justify-between border-t border-[#E4E9F0] pt-4 text-xs text-[#697586]">
          <Link to="/" className="hover:text-[#172033]">
            ← Back to Home
          </Link>
          <Link to="/login" className="text-[#4169F5] hover:underline">
            Customer Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
