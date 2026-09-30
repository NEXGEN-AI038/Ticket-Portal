import type { Priority, TicketStatus } from '@/types';
import { PRIORITY_COLORS, STATUS_COLORS, PRIORITY_DOT } from '@/constants';

export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span className={`badge ${PRIORITY_COLORS[priority]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${PRIORITY_DOT[priority]}`} />
      {priority}
    </span>
  );
}

export function StatusBadge({ status }: { status: TicketStatus }) {
  return <span className={`badge ${STATUS_COLORS[status]}`}>{status}</span>;
}
