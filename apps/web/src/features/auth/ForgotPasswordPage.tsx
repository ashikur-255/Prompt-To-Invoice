import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { Button, Card, Input } from '@prompttoinvoice/ui';
import { useForgotPasswordMutation } from '../../services/endpoints';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [devToken, setDevToken] = useState<string | undefined>();
  const [forgotPassword, { isLoading }] = useForgotPasswordMutation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await forgotPassword({ email }).unwrap();
    setDevToken(res.resetTokenDevOnly);
    setSubmitted(true);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F9FC] p-4">
      <Card className="w-full max-w-md p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#14243A] text-white">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#14243A]">Reset your password</h1>
            <p className="text-xs text-[#697586]">We will send a password reset link to your email</p>
          </div>
        </div>

        {submitted ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-[#BBEFD9] bg-[#ECFDF5] p-3 text-sm text-[#159B69]">
              If an account exists for <strong>{email}</strong>, reset instructions have been issued.
            </div>
            {devToken && (
              <div className="rounded-lg border border-[#C9DBFF] bg-[#EAF1FF] p-3 text-xs text-[#356AE6] break-all">
                Dev Reset Token: <code>{devToken}</code>
              </div>
            )}
            <Link to="/reset-password">
              <Button className="w-full">Continue to Reset Password</Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Account Email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
            />
            <Button type="submit" loading={isLoading} className="w-full">
              Send Reset Instructions
            </Button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-[#697586]">
          <Link to="/login" className="font-medium text-[#356AE6] hover:underline">
            Back to Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}
