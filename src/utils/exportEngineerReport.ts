import type { Ticket, Profile } from '@/lib/supabase';
import { SLA_TARGET_MINUTES, effectiveResolutionMs, formatDuration, getSla } from '@/utils/sla';
import { ticketRag, ragForCompliance, type EngineerRow, type Rag } from '@/utils/report';
import { downloadCsv, safeName } from '@/utils/csv';

const RAG_TEXT: Record<Rag, string> = { green: 'Green', amber: 'Amber', red: 'Red', none: '' };
const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : '');
const today = () => new Date().toISOString().slice(0, 10);

/** One line per engineer, plus a totals line. */
export function exportEngineerSummary(rows: EngineerRow[], periodLabel: string, companyName: string) {
  const header = [
    'Engineer', 'Email', 'Incidents Closed', 'SLA Met', 'SLA Not Met', 'Met but Tight (Amber)',
    'SLA Compliance %', 'RAG', 'Avg Time to Resolve (excl. hold)', 'Time Spent (mins)',
    'Open (assigned)', 'Open Overdue', 'Open At Risk',
  ];
  const body = rows.map((r) => [
    r.name, r.email, r.closed, r.met, r.missed, r.nearMiss,
    r.compliance === null ? '' : r.compliance, RAG_TEXT[r.rag],
    r.avgResolutionMs === null ? '' : formatDuration(r.avgResolutionMs),
    r.timeSpentMin, r.activeAssigned, r.breachedOpen, r.atRiskOpen,
  ]);
  const sum = (k: 'closed' | 'met' | 'missed' | 'nearMiss' | 'timeSpentMin' | 'activeAssigned' | 'breachedOpen' | 'atRiskOpen') =>
    rows.reduce((a, r) => a + r[k], 0);
  const closed = sum('closed');
  const pct = closed > 0 ? Math.round((sum('met') / closed) * 100) : null;
  const total = [
    'TOTAL', '', closed, sum('met'), sum('missed'), sum('nearMiss'),
    pct === null ? '' : pct, RAG_TEXT[ragForCompliance(pct)], '',
    sum('timeSpentMin'), sum('activeAssigned'), sum('breachedOpen'), sum('atRiskOpen'),
  ];
  downloadCsv(
    `${safeName(companyName)}_engineer_report_${today()}.csv`,
    [[`Engineer report - ${companyName} - ${periodLabel}`], [], header, ...body, total],
  );
}

/** One line per closed incident, with its SLA result and RAG colour. */
export function exportIncidents(
  tickets: Ticket[],
  getUser: (id: string | null) => Profile | null,
  periodLabel: string,
  companyName: string,
  now: number,
) {
  const header = [
    'Ticket ID', 'Title', 'Engineer', 'Requester', 'Priority', 'Service Category', 'Subcategory',
    'Closure Type', 'Opened', 'Resolved', 'Time to Resolve (excl. hold)', 'SLA Target', 'SLA Due',
    'SLA Result', 'RAG', 'Time Spent (mins)', 'User Confirmed?', 'Resolution / Work Performed',
  ];
  const body = tickets.map((t) => {
    const eff = effectiveResolutionMs(t);
    const target = SLA_TARGET_MINUTES[t.priority];
    return [
      `#${t.id.slice(-4).toUpperCase()}`, t.title,
      getUser(t.closed_by ?? t.assigned_to)?.name ?? '',
      t.on_behalf_of_name ?? getUser(t.created_by)?.name ?? '',
      t.priority, t.service_category ?? '', t.service_subcategory ?? '', t.closure_type ?? '',
      fmt(t.created_at), fmt(t.resolved_at), eff === null ? '' : formatDuration(eff),
      target ? formatDuration(target * 60_000) : '', fmt(t.sla_due_at),
      getSla(t, now).state === 'met' ? 'Met' : 'Not met', RAG_TEXT[ticketRag(t, now)],
      t.time_spent_minutes ?? '', t.user_confirmed ?? '', t.resolution_notes ?? '',
    ];
  });
  downloadCsv(
    `${safeName(companyName)}_closed_incidents_${today()}.csv`,
    [[`Closed incidents - ${companyName} - ${periodLabel}`], [], header, ...body],
  );
}
