import type { Ticket, Profile } from '@/lib/supabase';
import { SLA_TARGET_MINUTES, effectiveResolutionMs, getSla, isDone } from '@/utils/sla';

const DAY = 86_400_000;

/* ------------------------------------------------------------------ */
/* RAG (Red / Amber / Green)                                           */
/* ------------------------------------------------------------------ */
export type Rag = 'green' | 'amber' | 'red' | 'none';

/** Engineer / team RAG by SLA compliance (% of closed incidents that met the SLA). Change here if needed. */
export const RAG_THRESHOLDS = { green: 90, amber: 75 } as const;
/** A ticket that met its SLA but used more than 90% of the allowed time is shown Amber ("tight"). */
export const NEAR_MISS_RATIO = 0.1;

export function ragForCompliance(pct: number | null): Rag {
  if (pct === null) return 'none';
  if (pct >= RAG_THRESHOLDS.green) return 'green';
  if (pct >= RAG_THRESHOLDS.amber) return 'amber';
  return 'red';
}

/**
 * RAG for one ticket.
 *  Closed:  Green = SLA met · Amber = met, but with ≤10% of the time left · Red = SLA missed
 *  Open:    Red = overdue · Amber = close to the due time · none = comfortably within SLA
 */
export function ticketRag(t: Ticket, now: number = Date.now()): Rag {
  const sla = getSla(t, now);
  if (isDone(t)) {
    if (sla.state === 'missed') return 'red';
    const target = (SLA_TARGET_MINUTES[t.priority] ?? 0) * 60_000;
    if (target > 0 && sla.remainingMs !== null && sla.remainingMs <= target * NEAR_MISS_RATIO) return 'amber';
    return 'green';
  }
  if (sla.state === 'breached') return 'red';
  if (sla.state === 'at_risk') return 'amber';
  return 'none';
}

/* ------------------------------------------------------------------ */
/* Periods                                                             */
/* ------------------------------------------------------------------ */
export type PeriodKey = '7d' | '30d' | '90d' | 'month' | 'all' | 'custom';
export type Period = { from: number | null; to: number | null };

export const PERIOD_LABELS: Record<PeriodKey, string> = {
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
  '90d': 'Last 90 days',
  month: 'This month',
  all: 'All time',
  custom: 'Custom range',
};

export function resolvePeriod(
  key: PeriodKey,
  now: number,
  custom: { from?: string; to?: string } = {},
): Period {
  switch (key) {
    case '7d': return { from: now - 7 * DAY, to: now };
    case '30d': return { from: now - 30 * DAY, to: now };
    case '90d': return { from: now - 90 * DAY, to: now };
    case 'month': {
      const d = new Date(now);
      return { from: new Date(d.getFullYear(), d.getMonth(), 1).getTime(), to: now };
    }
    case 'custom': {
      const from = custom.from ? new Date(`${custom.from}T00:00:00`).getTime() : null;
      const to = custom.to ? new Date(`${custom.to}T23:59:59.999`).getTime() : null;
      return { from: from !== null && !Number.isNaN(from) ? from : null, to: to !== null && !Number.isNaN(to) ? to : null };
    }
    default: return { from: null, to: null };
  }
}

export function inPeriod(ts: number, p: Period): boolean {
  return (p.from === null || ts >= p.from) && (p.to === null || ts <= p.to);
}

/** Engineer credited with a ticket: who closed it, otherwise who it was assigned to. */
export const ownerId = (t: Ticket): string | null => t.closed_by ?? t.assigned_to ?? null;
export const UNASSIGNED_KEY = '__unassigned';
export const ownerKey = (t: Ticket): string => ownerId(t) ?? UNASSIGNED_KEY;

/** Resolved/closed tickets whose resolution time falls inside the period. */
export function closedInPeriod(tickets: Ticket[], p: Period): Ticket[] {
  return tickets.filter(
    (t) => isDone(t) && t.resolved_at !== null && inPeriod(new Date(t.resolved_at).getTime(), p),
  );
}

/* ------------------------------------------------------------------ */
/* Engineer table                                                      */
/* ------------------------------------------------------------------ */
export type EngineerRow = {
  key: string;
  id: string | null;
  name: string;
  email: string;
  closed: number;
  met: number;
  missed: number;
  nearMiss: number;           // subset of met
  compliance: number | null;  // % met
  rag: Rag;
  avgResolutionMs: number | null;
  timeSpentMin: number;
  activeAssigned: number;
  breachedOpen: number;
  atRiskOpen: number;
};

export function buildEngineerRows(tickets: Ticket[], users: Profile[], p: Period, now: number): EngineerRow[] {
  const rows = new Map<string, EngineerRow>();
  const sums = new Map<string, { ms: number; n: number }>();
  const byId = new Map(users.map((u) => [u.id, u]));

  const blank = (key: string, id: string | null, name: string, email: string): EngineerRow => ({
    key, id, name, email,
    closed: 0, met: 0, missed: 0, nearMiss: 0, compliance: null, rag: 'none',
    avgResolutionMs: null, timeSpentMin: 0, activeAssigned: 0, breachedOpen: 0, atRiskOpen: 0,
  });

  users
    .filter((u) => u.role === 'agent' || u.role === 'admin')
    .forEach((u) => rows.set(u.id, blank(u.id, u.id, u.name, u.email)));

  const row = (id: string | null): EngineerRow => {
    const key = id ?? UNASSIGNED_KEY;
    let r = rows.get(key);
    if (!r) {
      const u = id ? byId.get(id) : undefined;
      r = blank(key, id, id ? (u?.name ?? 'Former user') : 'Unassigned', u?.email ?? '');
      rows.set(key, r);
    }
    return r;
  };

  for (const t of closedInPeriod(tickets, p)) {
    const r = row(ownerId(t));
    r.closed++;
    if (getSla(t, now).state === 'met') r.met++;
    else r.missed++;
    if (ticketRag(t, now) === 'amber') r.nearMiss++;
    r.timeSpentMin += t.time_spent_minutes ?? 0;
    const eff = effectiveResolutionMs(t);
    if (eff !== null) {
      const s = sums.get(r.key) ?? { ms: 0, n: 0 };
      s.ms += eff;
      s.n++;
      sums.set(r.key, s);
    }
  }

  for (const t of tickets) {
    if (isDone(t) || !t.assigned_to) continue;
    const r = row(t.assigned_to);
    r.activeAssigned++;
    const state = getSla(t, now).state;
    if (state === 'breached') r.breachedOpen++;
    if (state === 'at_risk') r.atRiskOpen++;
  }

  const out = [...rows.values()].filter((r) => r.key !== UNASSIGNED_KEY || r.closed > 0);
  for (const r of out) {
    r.compliance = r.closed > 0 ? Math.round((r.met / r.closed) * 100) : null;
    r.rag = ragForCompliance(r.compliance);
    const s = sums.get(r.key);
    r.avgResolutionMs = s && s.n > 0 ? s.ms / s.n : null;
  }
  return out.sort((a, b) => b.closed - a.closed || (b.compliance ?? -1) - (a.compliance ?? -1) || a.name.localeCompare(b.name));
}

/* ------------------------------------------------------------------ */
/* Summary / trend / categories                                        */
/* ------------------------------------------------------------------ */
export type Summary = {
  closed: number;
  met: number;
  missed: number;
  nearMiss: number;
  compliance: number | null;
  rag: Rag;
  avgResolutionMs: number | null;
  timeSpentMin: number;
  openBreached: number;
  openAtRisk: number;
  openActive: number;
};

export function summarize(closed: Ticket[], open: Ticket[], now: number): Summary {
  let met = 0, nearMiss = 0, timeSpentMin = 0, resMs = 0, resN = 0;
  for (const t of closed) {
    if (getSla(t, now).state === 'met') met++;
    if (ticketRag(t, now) === 'amber') nearMiss++;
    timeSpentMin += t.time_spent_minutes ?? 0;
    const eff = effectiveResolutionMs(t);
    if (eff !== null) { resMs += eff; resN++; }
  }
  let openBreached = 0, openAtRisk = 0;
  for (const t of open) {
    const state = getSla(t, now).state;
    if (state === 'breached') openBreached++;
    if (state === 'at_risk') openAtRisk++;
  }
  const compliance = closed.length > 0 ? Math.round((met / closed.length) * 100) : null;
  return {
    closed: closed.length,
    met,
    missed: closed.length - met,
    nearMiss,
    compliance,
    rag: ragForCompliance(compliance),
    avgResolutionMs: resN > 0 ? resMs / resN : null,
    timeSpentMin,
    openBreached,
    openAtRisk,
    openActive: open.length,
  };
}

export type WeekBucket = { start: number; label: string; closed: number; met: number; compliance: number | null; rag: Rag };

/** Rolling 7-day buckets ending now (oldest first). */
export function weeklyTrend(tickets: Ticket[], now: number, weeks = 8): WeekBucket[] {
  const buckets: WeekBucket[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = now - (i + 1) * 7 * DAY;
    const end = now - i * 7 * DAY;
    const inWeek = tickets.filter(
      (t) => isDone(t) && t.resolved_at !== null && new Date(t.resolved_at).getTime() > start && new Date(t.resolved_at).getTime() <= end,
    );
    const met = inWeek.filter((t) => getSla(t, now).state === 'met').length;
    const compliance = inWeek.length > 0 ? Math.round((met / inWeek.length) * 100) : null;
    buckets.push({
      start,
      label: new Date(start).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }),
      closed: inWeek.length,
      met,
      compliance,
      rag: ragForCompliance(compliance),
    });
  }
  return buckets;
}

export type CategoryRow = { category: string; count: number; met: number; missed: number };

export function categoryBreakdown(closed: Ticket[], now: number = Date.now(), limit = 8): CategoryRow[] {
  const map = new Map<string, CategoryRow>();
  for (const t of closed) {
    const key = t.service_category?.trim() || 'Uncategorised';
    const r = map.get(key) ?? { category: key, count: 0, met: 0, missed: 0 };
    r.count++;
    if (getSla(t, now).state === 'met') r.met++;
    else r.missed++;
    map.set(key, r);
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.category.localeCompare(b.category)).slice(0, limit);
}
