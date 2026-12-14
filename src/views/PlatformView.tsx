import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  Building2, Plus, Ban, PlayCircle, ChevronDown, ChevronUp, Mail, X, Moon, Sun, LogOut,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { sendInviteEmail } from '@/lib/invite';
import { useApp } from '@/store';
import { GDLogo, DesignedBy } from '@/components/BrandLogo';

type CompanyRow = {
  id: string;
  name: string;
  status: 'active' | 'suspended';
  plan: string;
  created_at: string;
  user_count: number;
  ticket_count: number;
  open_ticket_count: number;
  admin_emails: string | null;
};
type UserRow = { id: string; name: string; email: string; role: string; created_at: string };
type InviteRow = { id: string; company_id: string; company_name: string; email: string; role: string; created_at: string };

const fmt = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export function PlatformView() {
  const [companies, setCompanies] = useState<CompanyRow[]>([]);
  const [invites, setInvites] = useState<InviteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [newPlan, setNewPlan] = useState('Starter');
  const [newAdmin, setNewAdmin] = useState('');
  const [creating, setCreating] = useState(false);

  const [expanded, setExpanded] = useState<string | null>(null);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('client');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [c, i] = await Promise.all([
      supabase.rpc('platform_list_companies'),
      supabase.rpc('platform_list_invitations'),
    ]);
    if (c.error) setError(c.error.message);
    else setCompanies((c.data ?? []) as CompanyRow[]);
    if (i.error) setError(i.error.message);
    else setInvites((i.data ?? []) as InviteRow[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const loadUsers = async (companyId: string) => {
    const { data, error: err } = await supabase.rpc('platform_list_users', { p_company: companyId });
    if (err) setError(err.message);
    else setUsers((data ?? []) as UserRow[]);
  };

  const createCompany = async () => {
    if (!newName.trim() || !newAdmin.trim() || creating) return;
    setCreating(true);
    setError(null);
    setNotice(null);
    const { error: err } = await supabase.rpc('platform_create_company', {
      p_name: newName.trim(),
      p_admin_email: newAdmin.trim(),
      p_plan: newPlan,
    });
    setCreating(false);
    if (err) {
      setError(err.message);
      return;
    }
    // An invitation e-mail is only needed if the admin was not attached directly (they had no account yet)
    const adminEmail = newAdmin.trim().toLowerCase();
    const { data: pending } = await supabase.rpc('platform_list_invitations');
    const waiting = ((pending ?? []) as InviteRow[]).some((i) => i.email.toLowerCase() === adminEmail);
    if (!waiting) {
      setNotice(`"${newName.trim()}" was created and ${adminEmail} was added as its admin.`);
    } else {
      const mail = await sendInviteEmail(adminEmail, { companyName: newName.trim(), role: 'admin' });
      setNotice(
        mail.error
          ? `"${newName.trim()}" was created, but the invitation e-mail could not be sent: ${mail.error} Use "Resend" under Pending invitations.`
          : `"${newName.trim()}" was created. An invitation e-mail was sent to ${adminEmail}; they become the company admin when they open the link.`,
      );
    }
    setNewName('');
    setNewAdmin('');
    setNewPlan('Starter');
    await load();
  };

  const toggleStatus = async (c: CompanyRow) => {
    const next = c.status === 'active' ? 'suspended' : 'active';
    if (next === 'suspended' && !window.confirm(`Suspend "${c.name}"? All its users will lose access until you re-activate it.`)) return;
    setError(null);
    setNotice(null);
    const { error: err } = await supabase.rpc('platform_set_company_status', { p_company: c.id, p_status: next });
    if (err) setError(err.message);
    await load();
  };

  const toggleExpand = async (c: CompanyRow) => {
    if (expanded === c.id) {
      setExpanded(null);
      return;
    }
    setExpanded(c.id);
    setUsers([]);
    setInviteEmail('');
    setInviteRole('client');
    await loadUsers(c.id);
  };

  const inviteUser = async (companyId: string) => {
    if (!inviteEmail.trim() || busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const { data, error: err } = await supabase.rpc('platform_invite_user', {
      p_company: companyId,
      p_email: inviteEmail.trim(),
      p_role: inviteRole,
    });
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    if (data === 'added') {
      setNotice('User added to the company.');
    } else {
      const company = companies.find((c) => c.id === companyId);
      const mail = await sendInviteEmail(inviteEmail.trim(), { companyName: company?.name ?? 'your company', role: inviteRole });
      setNotice(
        mail.error
          ? `Invitation saved, but the e-mail could not be sent: ${mail.error} Use "Resend" under Pending invitations.`
          : `Invitation e-mail sent to ${inviteEmail.trim().toLowerCase()}.`,
      );
    }
    setInviteEmail('');
    await Promise.all([load(), loadUsers(companyId)]);
  };

  const resendInvite = async (i: InviteRow) => {
    setError(null);
    setNotice(null);
    const mail = await sendInviteEmail(i.email, { companyName: i.company_name, role: i.role });
    if (mail.error) setError(mail.error);
    else setNotice(`Invitation e-mail sent again to ${i.email}.`);
  };

  const revokeInvite = async (id: string) => {
    setError(null);
    const { error: err } = await supabase.rpc('platform_revoke_invitation', { p_id: id });
    if (err) setError(err.message);
    await load();
  };

  const totals = companies.reduce(
    (acc, c) => ({
      companies: acc.companies + 1,
      users: acc.users + Number(c.user_count),
      tickets: acc.tickets + Number(c.ticket_count),
    }),
    { companies: 0, users: 0, tickets: 0 },
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Platform Admin</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Create and manage the companies on this portal. Ticket contents are private to each company.
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-400">{error}</div>
      )}
      {notice && (
        <div className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700 dark:bg-green-950/30 dark:text-green-400">{notice}</div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { label: 'Companies', value: totals.companies },
          { label: 'Users', value: totals.users },
          { label: 'Tickets', value: totals.tickets },
        ].map((m) => (
          <div key={m.label} className="card p-5">
            <p className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">{m.label}</p>
            <p className="mt-1 text-3xl font-bold text-gray-900 dark:text-white">{m.value}</p>
          </div>
        ))}
      </div>

      {/* Create company */}
      <div className="card p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-white">
          <Plus className="h-4 w-4" /> Create company
        </h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div>
            <label className="label">Company name</label>
            <input className="input" placeholder="Acme Inc." value={newName} onChange={(e) => setNewName(e.target.value)} />
          </div>
          <div>
            <label className="label">Admin email</label>
            <input className="input" type="email" placeholder="admin@acme.com" value={newAdmin} onChange={(e) => setNewAdmin(e.target.value)} />
          </div>
          <div>
            <label className="label">Plan</label>
            <select className="input" value={newPlan} onChange={(e) => setNewPlan(e.target.value)}>
              <option>Starter</option>
              <option>Pro</option>
              <option>Enterprise</option>
            </select>
          </div>
          <div className="flex items-end">
            <button onClick={createCompany} disabled={!newName.trim() || !newAdmin.trim() || creating} className="btn-primary w-full">
              <Building2 className="h-4 w-4" />
              {creating ? 'Creating…' : 'Create & invite admin'}
            </button>
          </div>
        </div>
      </div>

      {/* Companies */}
      <div className="card overflow-hidden">
        <div className="border-b border-gray-200 px-5 py-3 text-sm font-semibold text-gray-900 dark:border-gray-800 dark:text-white">
          Companies
        </div>
        {loading ? (
          <p className="p-5 text-sm text-gray-500">Loading…</p>
        ) : companies.length === 0 ? (
          <p className="p-5 text-sm text-gray-500">No companies yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-xs uppercase tracking-wide text-gray-500 dark:border-gray-800 dark:text-gray-400">
                  <th className="px-5 py-3 font-medium">Company</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-3 py-3 font-medium">Plan</th>
                  <th className="px-3 py-3 font-medium">Users</th>
                  <th className="px-3 py-3 font-medium">Tickets (open)</th>
                  <th className="px-3 py-3 font-medium">Admin(s)</th>
                  <th className="px-3 py-3 font-medium">Created</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {companies.map((c) => (
                  <CompanyRows
                    key={c.id}
                    c={c}
                    open={expanded === c.id}
                    users={users}
                    inviteEmail={inviteEmail}
                    inviteRole={inviteRole}
                    busy={busy}
                    onToggleOpen={() => toggleExpand(c)}
                    onToggleStatus={() => toggleStatus(c)}
                    onEmail={setInviteEmail}
                    onRole={setInviteRole}
                    onInvite={() => inviteUser(c.id)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pending invitations */}
      <div className="card overflow-hidden">
        <div className="border-b border-gray-200 px-5 py-3 text-sm font-semibold text-gray-900 dark:border-gray-800 dark:text-white">
          Pending invitations
        </div>
        {invites.length === 0 ? (
          <p className="p-5 text-sm text-gray-500">No pending invitations.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <tbody>
                {invites.map((i) => (
                  <tr key={i.id} className="border-b border-gray-100 last:border-0 dark:border-gray-800">
                    <td className="px-5 py-3">
                      <span className="flex items-center gap-2 text-gray-900 dark:text-white">
                        <Mail className="h-4 w-4 text-gray-400" /> {i.email}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-gray-600 dark:text-gray-300">{i.company_name}</td>
                    <td className="px-3 py-3 capitalize text-gray-600 dark:text-gray-300">{i.role}</td>
                    <td className="px-3 py-3 text-gray-400">{fmt(i.created_at)}</td>
                    <td className="px-5 py-3 text-right">
                      <button
                        onClick={() => resendInvite(i)}
                        className="btn-secondary mr-2 !px-2.5 !py-1.5 text-xs"
                        title="Send the invitation e-mail again"
                      >
                        Resend e-mail
                      </button>
                      <button
                        onClick={() => revokeInvite(i.id)}
                        className="rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30 dark:hover:text-red-400"
                        title="Revoke invitation"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function CompanyRows({
  c, open, users, inviteEmail, inviteRole, busy,
  onToggleOpen, onToggleStatus, onEmail, onRole, onInvite,
}: {
  c: CompanyRow; open: boolean; users: UserRow[]; inviteEmail: string; inviteRole: string; busy: boolean;
  onToggleOpen: () => void; onToggleStatus: () => void;
  onEmail: (v: string) => void; onRole: (v: string) => void; onInvite: () => void;
}) {
  const suspended = c.status === 'suspended';
  return (
    <>
      <tr className="border-b border-gray-100 dark:border-gray-800">
        <td className="px-5 py-3 font-medium text-gray-900 dark:text-white">{c.name}</td>
        <td className="px-3 py-3">
          <span
            className={`badge ${
              suspended
                ? 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400'
                : 'bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-400'
            }`}
          >
            {suspended ? 'Suspended' : 'Active'}
          </span>
        </td>
        <td className="px-3 py-3 text-gray-600 dark:text-gray-300">{c.plan}</td>
        <td className="px-3 py-3 text-gray-600 dark:text-gray-300">{Number(c.user_count)}</td>
        <td className="px-3 py-3 text-gray-600 dark:text-gray-300">
          {Number(c.ticket_count)} ({Number(c.open_ticket_count)})
        </td>
        <td className="max-w-[220px] truncate px-3 py-3 text-gray-600 dark:text-gray-300" title={c.admin_emails ?? ''}>
          {c.admin_emails ?? '—'}
        </td>
        <td className="px-3 py-3 text-gray-400">{fmt(c.created_at)}</td>
        <td className="px-5 py-3">
          <div className="flex justify-end gap-2">
            <button onClick={onToggleOpen} className="btn-secondary !px-2.5 !py-1.5 text-xs">
              Users {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
            <button onClick={onToggleStatus} className="btn-secondary !px-2.5 !py-1.5 text-xs">
              {suspended ? <PlayCircle className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
              {suspended ? 'Activate' : 'Suspend'}
            </button>
          </div>
        </td>
      </tr>
      {open && (
        <tr className="border-b border-gray-100 bg-gray-50/60 dark:border-gray-800 dark:bg-gray-900/40">
          <td colSpan={8} className="px-5 py-4">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Members</p>
                {users.length === 0 ? (
                  <p className="text-sm text-gray-500">No members yet.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {users.map((u) => (
                      <li key={u.id} className="flex items-center justify-between text-sm">
                        <span className="text-gray-900 dark:text-white">
                          {u.name} <span className="text-gray-400">· {u.email}</span>
                        </span>
                        <span className="capitalize text-gray-500 dark:text-gray-400">{u.role}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Invite a user</p>
                <div className="flex flex-wrap gap-2">
                  <input
                    className="input min-w-[200px] flex-1"
                    type="email"
                    placeholder="person@example.com"
                    value={inviteEmail}
                    onChange={(e) => onEmail(e.target.value)}
                  />
                  <select className="input w-auto" value={inviteRole} onChange={(e) => onRole(e.target.value)}>
                    <option value="client">Client</option>
                    <option value="agent">Agent</option>
                    <option value="admin">Admin</option>
                  </select>
                  <button onClick={onInvite} disabled={!inviteEmail.trim() || busy} className="btn-primary">
                    Invite
                  </button>
                </div>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

/** Standalone page shell for platform admins who are not members of any company. */
export function PlatformShell({ children }: { children: ReactNode }) {
  const { profile, theme, toggleTheme, signOut } = useApp();
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-gray-200 bg-white/80 px-4 backdrop-blur-md dark:border-gray-800 dark:bg-gray-900/80 md:px-6">
        <div className="flex items-center gap-2.5">
          <GDLogo className="h-9 w-9" />
          <div>
            <p className="text-sm font-bold text-gray-900 dark:text-white">SupportHub</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">Platform Admin</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden text-sm text-gray-500 dark:text-gray-400 sm:inline">{profile?.email}</span>
          <button onClick={toggleTheme} className="btn-secondary !p-2" aria-label="Toggle theme">
            {theme === 'light' ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
          </button>
          <button onClick={signOut} className="btn-secondary !p-2" title="Sign out" aria-label="Sign out">
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 md:px-6">{children}</main>
      <footer className="pb-8">
        <DesignedBy />
      </footer>
    </div>
  );
}
