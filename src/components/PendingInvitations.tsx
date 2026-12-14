import { useCallback, useEffect, useState } from 'react';
import { Mail, RefreshCw, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { sendInviteEmail } from '@/lib/invite';
import { useApp } from '@/store';

type Invite = { id: string; email: string; role: string; created_at: string };

/** Invitations that have not been accepted yet, with Resend and Revoke. Visible to company admins only (enforced by RLS). */
export function PendingInvitations({ refreshKey }: { refreshKey: number }) {
  const { company } = useApp();
  const [invites, setInvites] = useState<Invite[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('invitations')
      .select('id, email, role, created_at')
      .order('created_at', { ascending: false });
    setInvites((data ?? []) as Invite[]);
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const resend = async (i: Invite) => {
    setBusy(i.id);
    setMsg(null);
    const { error } = await sendInviteEmail(i.email, { companyName: company?.name ?? 'your company', role: i.role });
    setBusy(null);
    setMsg(error ? { ok: false, text: error } : { ok: true, text: `Invitation e-mail sent again to ${i.email}.` });
  };

  const revoke = async (i: Invite) => {
    if (!window.confirm(`Cancel the invitation for ${i.email}?`)) return;
    setBusy(i.id);
    setMsg(null);
    const { error } = await supabase.from('invitations').delete().eq('id', i.id);
    setBusy(null);
    if (error) setMsg({ ok: false, text: error.message });
    await load();
  };

  if (invites.length === 0 && !msg) return null;

  return (
    <div className="card mt-6 overflow-hidden">
      <div className="border-b border-gray-200 px-5 py-3 text-sm font-semibold text-gray-900 dark:border-gray-800 dark:text-white">
        Pending invitations <span className="font-normal text-gray-400">({invites.length})</span>
      </div>
      {msg && (
        <p className={`px-5 py-2 text-sm ${msg.ok ? 'text-green-700 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>{msg.text}</p>
      )}
      <ul className="divide-y divide-gray-100 dark:divide-gray-800">
        {invites.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
            <span className="flex items-center gap-2 text-gray-900 dark:text-white">
              <Mail className="h-4 w-4 text-gray-400" /> {i.email}
              <span className="badge bg-gray-100 capitalize text-gray-600 dark:bg-gray-800 dark:text-gray-300">{i.role}</span>
            </span>
            <span className="flex items-center gap-2">
              <button disabled={busy === i.id} onClick={() => resend(i)} className="btn-secondary !px-2.5 !py-1.5 text-xs">
                <RefreshCw className="h-3.5 w-3.5" /> Resend e-mail
              </button>
              <button
                disabled={busy === i.id}
                onClick={() => revoke(i)}
                className="rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30 dark:hover:text-red-400"
                title="Cancel invitation"
              >
                <X className="h-4 w-4" />
              </button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
