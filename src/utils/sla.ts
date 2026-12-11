import { useEffect, useState } from 'react';
import type { Ticket } from '@/lib/supabase';

export type SlaState = 'met' | 'missed' | 'paused' | 'ok' | 'at_risk' | 'breached';

export type SlaInfo = {
  state: SlaState;
  /** Short text for badges, e.g. "3h 20m left" */
  label: string;
  /** ms until due (negative = overdue). Null when the ticket has no SLA data. */
  remainingMs: number | null;
};

/** Resolution targets in minutes. KEEP IN SYNC with sla_target_minutes() in the database migration. */
export const SLA_TARGET_MINUTES: Record<string, number> = { Urgent: 240, High: 480, Medium: 1440, Low: 4320 };

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** 90m -> "1h 30m", 3 days 4h -> "3d 4h", 40s -> "<1m" */
export function formatDuration(ms: number): string {
  const abs = Math.abs(ms);
  if (abs < MIN) return '<1m';
  const d = Math.floor(abs / DAY);
  const h = Math.floor((abs % DAY) / HOUR);
  const m = Math.floor((abs % HOUR) / MIN);
  if (d > 0) return h > 0 ? `${d}d ${h}h` : `${d}d`;
  if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
  return `${m}m`;
}

export function isDone(t: Pick<Ticket, 'status'>): boolean {
  return t.status === 'Resolved' || t.status === 'Closed';
}

/** SLA clock state for one ticket (resolution SLA, calendar hours, paused while On Hold / Waiting). */
export function getSla(t: Ticket, now: number = Date.now()): SlaInfo {
  if (!t.sla_due_at) return { state: 'ok', label: 'No SLA', remainingMs: null };
  const due = new Date(t.sla_due_at).getTime();

  if (isDone(t)) {
    const resolved = t.resolved_at ? new Date(t.resolved_at).getTime() : due;
    return resolved <= due
      ? { state: 'met', label: 'SLA met', remainingMs: due - resolved }
      : { state: 'missed', label: `SLA missed by ${formatDuration(resolved - due)}`, remainingMs: due - resolved };
  }

  if (t.paused_at) {
    // The due date moves out while paused, so the remaining time is frozen.
    const frozen = due - new Date(t.paused_at).getTime();
    return { state: 'paused', label: `Paused · ${formatDuration(frozen)} left`, remainingMs: frozen };
  }

  const remaining = due - now;
  if (remaining < 0) {
    return { state: 'breached', label: `Overdue ${formatDuration(remaining)}`, remainingMs: remaining };
  }
  const total = due - new Date(t.created_at).getTime();
  const atRisk = remaining <= Math.max(30 * MIN, total * 0.2);
  return {
    state: atRisk ? 'at_risk' : 'ok',
    label: `${formatDuration(remaining)} left`,
    remainingMs: remaining,
  };
}

/** Time actually worked on the ticket: elapsed time minus time spent on hold. */
export function effectiveResolutionMs(t: Ticket): number | null {
  if (!t.resolved_at) return null;
  const elapsed = new Date(t.resolved_at).getTime() - new Date(t.created_at).getTime();
  return Math.max(0, elapsed - (t.sla_paused_seconds ?? 0) * 1000);
}

export type EngineerStats = {
  total: number;
  open: number;
  inProgress: number;
  onHold: number;      // On Hold + Waiting on Customer
  closed: number;      // Resolved + Closed
  active: number;
  breached: number;
  atRisk: number;
  slaCompliance: number | null; // % of finished tickets resolved within SLA
  avgResolutionMs: number | null;
  unassigned: number;
};

export function computeStats(tickets: Ticket[], now: number = Date.now()): EngineerStats {
  let open = 0, inProgress = 0, onHold = 0, closed = 0, breached = 0, atRisk = 0, unassigned = 0;
  let met = 0, finished = 0, resMs = 0, resCount = 0;

  for (const t of tickets) {
    if (t.status === 'Open') open++;
    else if (t.status === 'In Progress') inProgress++;
    else if (t.status === 'On Hold' || t.status === 'Waiting on Customer') onHold++;
    else closed++;

    if (isDone(t)) {
      finished++;
      if (getSla(t, now).state === 'met') met++;
      const eff = effectiveResolutionMs(t);
      if (eff !== null) { resMs += eff; resCount++; }
    } else {
      const s = getSla(t, now).state;
      if (s === 'breached') breached++;
      if (s === 'at_risk') atRisk++;
      if (!t.assigned_to) unassigned++;
    }
  }

  return {
    total: tickets.length,
    open, inProgress, onHold, closed,
    active: tickets.length - closed,
    breached, atRisk, unassigned,
    slaCompliance: finished > 0 ? Math.round((met / finished) * 100) : null,
    avgResolutionMs: resCount > 0 ? resMs / resCount : null,
  };
}

/** Re-renders the component every `intervalMs` so countdowns stay current. */
export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}
