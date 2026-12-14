import type { TicketWithRelations } from '@/store';
import type { Profile } from '@/lib/supabase';
import { effectiveResolutionMs, formatDuration, getSla, isDone } from '@/utils/sla';

const esc = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v);
  // Neutralise spreadsheet formula injection (cells starting with = + - @)
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : '');

/** Downloads resolved/closed tickets as CSV, laid out like the "Closure Log Template". */
export function exportClosureLog(
  tickets: TicketWithRelations[],
  getUser: (id: string | null) => Profile | null,
  companyName: string,
) {
  const header = [
    'Ticket ID', 'Date Closed', 'Engineer', 'Requester', 'Logged By', 'Category', 'Subcategory',
    'Issue Summary', 'Resolution / Work Performed', 'Closure Type', 'Time Spent (mins)',
    'User Confirmed?', 'Priority', 'Opened', 'Resolved', 'SLA Due', 'SLA Result', 'Time to Resolve (excl. hold)',
  ];

  const rows = tickets
    .filter(isDone)
    .sort((a, b) => (b.resolved_at ?? '').localeCompare(a.resolved_at ?? ''))
    .map((t) => {
      const eff = effectiveResolutionMs(t);
      return [
        `#${t.id.slice(-4).toUpperCase()}`,
        fmt(t.closed_at ?? t.resolved_at),
        getUser(t.closed_by ?? t.assigned_to)?.name ?? '',
        t.on_behalf_of_name ?? getUser(t.created_by)?.name ?? '',
        getUser(t.created_by)?.name ?? '',
        t.service_category ?? '',
        t.service_subcategory ?? '',
        t.title,
        t.resolution_notes ?? '',
        t.closure_type ?? '',
        t.time_spent_minutes ?? '',
        t.user_confirmed ?? '',
        t.priority,
        fmt(t.created_at),
        fmt(t.resolved_at),
        fmt(t.sla_due_at),
        getSla(t).state === 'met' ? 'Met' : 'Missed',
        eff === null ? '' : formatDuration(eff),
      ];
    });

  const csv = [header, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${companyName.replace(/[^a-z0-9]+/gi, '_')}_closure_log_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
