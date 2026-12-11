import { Clock, CheckCircle2, PauseCircle, AlertTriangle, XCircle } from 'lucide-react';
import type { Ticket } from '@/lib/supabase';
import { getSla, type SlaState } from '@/utils/sla';

const STYLES: Record<SlaState, string> = {
  ok: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300',
  at_risk: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  breached: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  paused: 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300',
  met: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
  missed: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
};

const ICONS: Record<SlaState, typeof Clock> = {
  ok: Clock,
  at_risk: AlertTriangle,
  breached: AlertTriangle,
  paused: PauseCircle,
  met: CheckCircle2,
  missed: XCircle,
};

export function SlaBadge({ ticket, now }: { ticket: Ticket; now?: number }) {
  const sla = getSla(ticket, now);
  const Icon = ICONS[sla.state];
  return (
    <span className={`badge ${STYLES[sla.state]}`} title="Resolution SLA">
      <Icon className="h-3 w-3" />
      {sla.label}
    </span>
  );
}
