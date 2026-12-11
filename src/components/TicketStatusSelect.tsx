import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp, type TicketWithRelations } from '@/store';
import { CloseTicketModal } from '@/components/CloseTicketModal';
import { STATUSES, CLOSING_STATUSES } from '@/constants';
import type { TicketStatus } from '@/types';

/**
 * Status dropdown. Choosing Resolved / Closed opens the closure form first;
 * every other status is applied immediately.
 */
export function TicketStatusSelect({
  ticket, className = 'input',
}: {
  ticket: TicketWithRelations;
  className?: string;
}) {
  const { updateTicketStatus } = useApp();
  const [closingAs, setClosingAs] = useState<TicketStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onChange = async (next: TicketStatus) => {
    setError(null);
    if (next === ticket.status) return;
    if (CLOSING_STATUSES.includes(next)) {
      setClosingAs(next);
      return;
    }
    const { error: err } = await updateTicketStatus(ticket.id, next);
    if (err) setError(err);
  };

  return (
    // stopPropagation: this control is also used inside clickable table rows
    <div onClick={(e) => e.stopPropagation()}>
      <select
        className={className}
        value={ticket.status}
        onChange={(e) => onChange(e.target.value as TicketStatus)}
      >
        {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
      </select>
      {error && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
      {closingAs &&
        createPortal(
          <CloseTicketModal ticket={ticket} target={closingAs} onClose={() => setClosingAs(null)} />,
          document.body,
        )}
    </div>
  );
}
