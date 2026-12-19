import { useState } from 'react';
import { useSelector } from 'react-redux';
import { ShieldCheck, Trash2 } from 'lucide-react';
import { Card, Button, Input, Badge } from '@prompttoinvoice/ui';
import type { RootState } from '../../app/store/store';
import {
  useCreateOrganizationMutation,
  useSetupMfaMutation,
  useEnableMfaMutation,
  useListSessionsQuery,
  useRevokeSessionMutation,
} from '../../services/endpoints';

export function SettingsPage() {
  const { user } = useSelector((s: RootState) => s.auth);
  const [orgName, setOrgName] = useState('');
  const [createOrg, { isLoading }] = useCreateOrganizationMutation();
  const [setupMfa] = useSetupMfaMutation();
  const [enableMfa] = useEnableMfaMutation();
  const { data: sessions = [] } = useListSessionsQuery();
  const [revokeSession] = useRevokeSessionMutation();

  const [mfaSecret, setMfaSecret] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgName.trim()) return;
    await createOrg({ name: orgName.trim() }).unwrap();
    setOrgName('');
    setMsg('New organization created. Reloading...');
    window.location.reload();
  };

  const handleSetupMfa = async () => {
    const res = await setupMfa().unwrap();
    setMfaSecret(res.secret);
  };

  const handleEnableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    await enableMfa({ code: mfaCode }).unwrap();
    setMfaSecret(null);
    setMfaCode('');
    setMsg('Two-factor authentication enabled.');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#14243A]">Account & Organization Settings</h1>
        <p className="text-sm text-[#697586]">Manage your profile, MFA security, sessions, and workspaces</p>
      </div>

      {msg && (
        <div className="rounded-lg border border-[#BBEFD9] bg-[#ECFDF5] p-3 text-sm text-[#159B69]">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card className="p-6 space-y-3">
          <h2 className="text-base font-semibold text-[#14243A]">User Profile & Security</h2>
          <p className="text-sm">
            <strong>Name:</strong> {user?.firstName} {user?.lastName}
          </p>
          <p className="text-sm">
            <strong>Email:</strong> {user?.email}
          </p>
          <div className="flex items-center gap-2 text-sm">
            <strong>Email Verified:</strong>
            <Badge variant={user?.emailVerified ? 'success' : 'warning'}>
              {user?.emailVerified ? 'Verified' : 'Pending'}
            </Badge>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <strong>Two-Factor Auth (MFA):</strong>
            <Badge variant={user?.mfaEnabled ? 'success' : 'neutral'}>
              {user?.mfaEnabled ? 'Enabled' : 'Disabled'}
            </Badge>
          </div>

          {!user?.mfaEnabled && !mfaSecret && (
            <Button size="sm" variant="secondary" onClick={handleSetupMfa}>
              <ShieldCheck className="h-4 w-4" />
              Configure TOTP MFA
            </Button>
          )}

          {mfaSecret && (
            <form onSubmit={handleEnableMfa} className="space-y-3 rounded-lg bg-[#F7F9FC] p-3">
              <p className="text-xs text-[#697586]">
                Add this secret to your authenticator app: <strong className="text-[#172033]">{mfaSecret}</strong>
              </p>
              <Input
                label="6-Digit Verification Code"
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                maxLength={6}
                required
              />
              <Button size="sm" type="submit">Enable MFA</Button>
            </form>
          )}
        </Card>

        <Card className="p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#14243A]">Create Additional Organization</h2>
          <form onSubmit={handleCreateOrg} className="space-y-3">
            <Input
              label="Organization Name"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="New Venture LLC"
              required
            />
            <Button type="submit" loading={isLoading}>
              Create Organization
            </Button>
          </form>
        </Card>
      </div>

      <Card className="p-6">
        <h2 className="mb-4 text-base font-semibold text-[#14243A]">Active Sessions</h2>
        <div className="divide-y divide-[#E4E9F0] text-sm">
          {sessions.map((s: any) => (
            <div key={s.id} className="flex items-center justify-between py-3">
              <div>
                <p className="font-medium text-[#172033]">{s.userAgent || 'Browser Session'}</p>
                <p className="text-xs text-[#697586]">
                  IP: {s.ipAddress || 'unknown'} · Created {new Date(s.createdAt).toLocaleString()}
                </p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => revokeSession(s.id)}>
                <Trash2 className="h-4 w-4 text-[#DC5555]" />
                Revoke
              </Button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
