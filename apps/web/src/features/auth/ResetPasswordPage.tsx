import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { Button, Card, Input } from '@prompttoinvoice/ui';
import { useResetPasswordMutation } from '../../services/endpoints';

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get('token') ?? '');
  const [newPassword, setNewPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resetPassword, { isLoading }] = useResetPasswordMutation();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await resetPassword({ token, newPassword }).unwrap();
      navigate('/login');
    } catch (err: any) {
      setErrorMsg(err?.data?.error?.message || 'Invalid or expired reset token');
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
            <h1 className="text-xl font-bold text-[#14243A]">Choose a new password</h1>
            <p className="text-xs text-[#697586]">All existing sessions will be revoked</p>
          </div>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-lg border border-[#F7C6C6] bg-[#FEF2F2] p-3 text-sm text-[#DC5555]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Reset Token"
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />
          <Input
            label="New Password"
            type="password"
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          <Button type="submit" loading={isLoading} className="w-full">
            Update Password
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-[#697586]">
          <Link to="/login" className="font-medium text-[#356AE6] hover:underline">
            Back to Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}
