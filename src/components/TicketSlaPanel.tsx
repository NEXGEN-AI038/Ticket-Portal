import type { ReactNode } from 'react';
import { Timer, CheckSquare } from 'lucide-react';
import type { TicketWithRelations } from '@/store';
import type { Profile } from '@/lib/supabase';
import { SlaBadge } from '@/components/SlaBadge';
import { formatDate } from '@/utils/date';
import { SLA_TARGET_MINUTES, effectiveResolutionMs, formatDuration, isDone } from '@/utils/sla';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-0.5 text-xs font-medium uppercase tracking-wide text-gray-400">{label}</p>
      <div className="text-sm text-gray-700 dark:text-gray-200">{children}</div>
    </div>
  );
}

/** Opened / SLA / closed timeline plus the closure summary. */
export function TicketSlaPanel({
  ticket, now, isStaff, closedBy,
}: {
  ticket: TicketWithRelations;
  now: number;
  isStaff: boolean;
  closedBy: Profile | null;
}) {
  const done = isDone(ticket);
  const target = SLA_TARGET_MINUTES[ticket.priority];
  const eff = effectiveResolutionMs(ticket);
  const pausedMs =
    (ticket.sla_paused_seconds ?? 0) * 1000 +
    (ticket.paused_at ? Math.max(0, now - new Date(ticket.paused_at).getTime()) : 0);

  return (
    <div className="mb-6 space-y-4">
      <div className="card p-4">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-white">
          <Timer className="h-4 w-4" /> Timeline &amp; SLA
        </h3>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <Row label="Opened">{formatDate(ticket.created_at)}</Row>
          <Row label="SLA target">
            {target ? `${formatDuration(target * 60_000)} (${ticket.priority})` : '—'}
          </Row>
          <Row label="SLA status"><SlaBadge ticket={ticket} now={now} /></Row>
          <Row label="SLA due">{ticket.sla_due_at ? formatDate(ticket.sla_due_at) : '—'}</Row>
          <Row label="Resolved">{ticket.resolved_at ? formatDate(ticket.resolved_at) : '—'}</Row>
          <Row label="Closed">{ticket.closed_at ? formatDate(ticket.closed_at) : '—'}</Row>
          <Row label="Time on hold">{pausedMs > 0 ? formatDuration(pausedMs) : 'None'}</Row>
          {done && eff !== null && <Row label="Time to resolve (excl. hold)">{formatDuration(eff)}</Row>}
        </div>
        {ticket.paused_at && (
          <p className="mt-3 text-xs text-orange-600 dark:text-orange-400">
            The SLA clock is paused while the ticket is {ticket.status}. The due time moves out by the time spent on hold.
          </p>
        )}
      </div>

      {done && (
        <div className="card p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-white">
            <CheckSquare className="h-4 w-4" /> Closure details
          </h3>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Row label="Service category">{ticket.service_category ?? '—'}</Row>
            <Row label="Subcategory">{ticket.service_subcategory ?? '—'}</Row>
            <Row label="Closure type">{ticket.closure_type ?? '—'}</Row>
            {isStaff && (
              <Row label="Time spent">
                {ticket.time_spent_minutes === null ? '—' : `${ticket.time_spent_minutes} min`}
              </Row>
            )}
            <Row label="User confirmed">{ticket.user_confirmed ?? '—'}</Row>
            <Row label="Closed by">{closedBy?.name ?? '—'}</Row>
          </div>
          {ticket.resolution_notes && (
            <div className="mt-4">
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-gray-400">Resolution / work performed</p>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-600 dark:text-gray-300">
                {ticket.resolution_notes}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
