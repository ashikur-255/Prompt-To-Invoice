import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { Card, Button, Input, Badge } from '@prompttoinvoice/ui';
import { SYSTEM_ROLES } from '@prompttoinvoice/config';
import { useListTeamMembersQuery, useInviteTeamMemberMutation, useListTeamActivityQuery } from '../../services/endpoints';

export function TeamPage() {
  const { data: members = [] } = useListTeamMembersQuery();
  const { data: activity = [] } = useListTeamActivityQuery();
  const [inviteMember, { isLoading }] = useInviteTeamMemberMutation();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('MEMBER');
  const [notice, setNotice] = useState<string | null>(null);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    await inviteMember({ email, role }).unwrap();
    setEmail('');
    setNotice(`Invitation sent to ${email}`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#14243A]">Team & Permissions</h1>
        <p className="text-sm text-[#697586]">Manage organization members and RBAC roles</p>
      </div>

      <Card className="p-6">
        <h2 className="mb-4 text-sm font-semibold text-[#14243A]">Invite Team Member</h2>
        {notice && (
          <div className="mb-4 rounded-lg border border-[#BBEFD9] bg-[#ECFDF5] p-3 text-sm text-[#159B69]">
            {notice}
          </div>
        )}
        <form onSubmit={handleInvite} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Input
              label="Colleague Email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="colleague@company.com"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#172033]">Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="h-10 rounded-lg border border-[#E4E9F0] bg-white px-3 text-sm"
            >
              {SYSTEM_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" loading={isLoading}>
            <UserPlus className="h-4 w-4" />
            Send Invite
          </Button>
        </form>
      </Card>

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#E4E9F0] bg-[#F7F9FC] text-left text-xs uppercase text-[#697586]">
              <th className="px-4 py-3">Member</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Joined</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E9F0]">
            {members.map((m: any) => (
              <tr key={m.id}>
                <td className="px-4 py-3 font-medium text-[#172033]">
                  {m.firstName} {m.lastName}
                </td>
                <td className="px-4 py-3 text-[#697586]">{m.email}</td>
                <td className="px-4 py-3">
                  <Badge variant="info">{m.role}</Badge>
                </td>
                <td className="px-4 py-3 text-[#697586]">
                  {new Date(m.joinedAt).toLocaleDateString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card className="p-6">
        <h2 className="mb-4 text-base font-semibold text-[#14243A]">Organization Activity History</h2>
        {activity.length === 0 ? (
          <p className="text-sm text-[#697586]">No activity recorded yet.</p>
        ) : (
          <div className="divide-y divide-[#E4E9F0] text-sm">
            {activity.slice(0, 15).map((log: any) => (
              <div key={log.id} className="flex items-center justify-between py-2.5">
                <div>
                  <span className="font-medium text-[#172033]">{log.action}</span>
                  <span className="ml-2 text-xs text-[#697586]">
                    {log.resourceType} · {log.user?.email || 'System'}
                  </span>
                </div>
                <span className="text-xs text-[#697586]">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
