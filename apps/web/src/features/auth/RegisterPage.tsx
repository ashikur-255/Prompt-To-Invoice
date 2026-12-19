import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { Sparkles } from 'lucide-react';
import { Button, Card, Input } from '@prompttoinvoice/ui';
import { useRegisterMutation } from '../../services/endpoints';
import { baseApi } from '../../services/api';
import { setSession } from '../../app/store/store';

export function RegisterPage() {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [register, { isLoading }] = useRegisterMutation();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      const res = await register({
        firstName,
        lastName,
        organizationName: organizationName || undefined,
        email,
        password,
      }).unwrap();
      dispatch(baseApi.util.resetApiState());
      dispatch(setSession(res));
      navigate('/dashboard');
    } catch (err: any) {
      setErrorMsg(err?.data?.error?.message || 'Registration failed');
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
            <h1 className="text-xl font-bold text-[#14243A]">Create your account</h1>
            <p className="text-xs text-[#697586]">Start creating invoices from natural language</p>
          </div>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-lg border border-[#F7C6C6] bg-[#FEF2F2] p-3 text-sm text-[#DC5555]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="First Name"
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
            />
            <Input
              label="Last Name"
              required
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
            />
          </div>
          <Input
            label="Organization / Business Name"
            value={organizationName}
            onChange={(e) => setOrganizationName(e.target.value)}
            placeholder="Acme Studio LLC"
          />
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
            hint="At least 8 chars with uppercase, lowercase, and a number"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Button type="submit" loading={isLoading} className="w-full">
            Create Account
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-[#697586]">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-[#356AE6] hover:underline">
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}
