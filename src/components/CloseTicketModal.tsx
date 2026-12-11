import { useMemo, useState } from 'react';
import { useApp, type TicketWithRelations } from '@/store';
import { Modal } from '@/components/Modal';
import {
  SERVICE_CATEGORIES, SERVICE_CATEGORY_NAMES, CLOSURE_TYPES, USER_CONFIRMED_OPTIONS,
} from '@/closureCategories';
import { formatDate } from '@/utils/date';
import type { TicketStatus } from '@/types';

/** Collects the closure details (category, notes, time spent…) before a ticket is resolved or closed. */
export function CloseTicketModal({
  ticket, target, onClose,
}: {
  ticket: TicketWithRelations;
  target: TicketStatus;
  onClose: () => void;
}) {
  const { updateTicketStatus } = useApp();

  const [category, setCategory] = useState(ticket.service_category ?? '');
  const [subcategory, setSubcategory] = useState(ticket.service_subcategory ?? '');
  const [closureType, setClosureType] = useState(ticket.closure_type ?? 'Resolved');
  const [timeSpent, setTimeSpent] = useState(ticket.time_spent_minutes?.toString() ?? '');
  const [confirmed, setConfirmed] = useState(ticket.user_confirmed ?? '');
  const [notes, setNotes] = useState(ticket.resolution_notes ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const subcategories = useMemo(() => SERVICE_CATEGORIES[category] ?? [], [category]);
  const scope = subcategories.find((s) => s.name === subcategory)?.scope;

  const minutes = timeSpent.trim() === '' ? NaN : Number(timeSpent);
  const valid =
    category !== '' &&
    subcategory !== '' &&
    closureType !== '' &&
    confirmed !== '' &&
    notes.trim().length >= 10 &&
    Number.isInteger(minutes) && minutes >= 0;

  const submit = async () => {
    if (!valid || saving) return;
    setSaving(true);
    setError(null);
    const { error: err } = await updateTicketStatus(ticket.id, target, {
      service_category: category,
      service_subcategory: subcategory,
      closure_type: closureType,
      resolution_notes: notes.trim(),
      time_spent_minutes: minutes,
      user_confirmed: confirmed,
    });
    setSaving(false);
    if (err) {
      setError(err);
      return;
    }
    onClose();
  };

  return (
    <Modal open onClose={onClose} title={`Mark ticket as ${target}`} size="lg">
      <div className="space-y-4">
        <p className="rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-500 dark:bg-gray-800/60 dark:text-gray-400">
          <span className="font-medium text-gray-700 dark:text-gray-200">{ticket.title}</span>
          {' · '}opened {formatDate(ticket.created_at)}. Closing time is recorded automatically.
        </p>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Service category *</label>
            <select
              className="input"
              value={category}
              onChange={(e) => { setCategory(e.target.value); setSubcategory(''); }}
            >
              <option value="">Select category…</option>
              {SERVICE_CATEGORY_NAMES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Subcategory *</label>
            <select
              className="input"
              value={subcategory}
              disabled={!category}
              onChange={(e) => setSubcategory(e.target.value)}
            >
              <option value="">{category ? 'Select subcategory…' : 'Choose a category first'}</option>
              {subcategories.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
            </select>
          </div>
        </div>
        {scope && <p className="-mt-2 text-xs text-gray-400">{scope}</p>}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="label">Closure type *</label>
            <select className="input" value={closureType} onChange={(e) => setClosureType(e.target.value)}>
              {CLOSURE_TYPES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Time spent (minutes) *</label>
            <input
              className="input"
              type="number"
              min={0}
              step={1}
              placeholder="e.g. 45"
              value={timeSpent}
              onChange={(e) => setTimeSpent(e.target.value)}
            />
          </div>
          <div>
            <label className="label">User confirmed? *</label>
            <select className="input" value={confirmed} onChange={(e) => setConfirmed(e.target.value)}>
              <option value="">Select…</option>
              {USER_CONFIRMED_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>
        <p className="-mt-2 text-xs text-gray-400">
          Time spent is the hands-on work in minutes, not the time the ticket was open.
        </p>

        <div>
          <label className="label">Resolution / work performed *</label>
          <textarea
            className="input min-h-[110px]"
            placeholder="Short, factual note of what was done. Do not enter passwords or personal data."
            value={notes}
            maxLength={5000}
            onChange={(e) => setNotes(e.target.value)}
          />
          <p className="mt-1 text-xs text-gray-400">
            {notes.trim().length < 10 ? `At least 10 characters (${notes.trim().length}/10)` : `${notes.trim().length} characters`}
          </p>
        </div>

        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

        <div className="flex justify-end gap-3 pt-2">
          <button onClick={onClose} className="btn-secondary">Cancel</button>
          <button onClick={submit} disabled={!valid || saving} className="btn-primary">
            {saving ? 'Saving…' : `Mark as ${target}`}
          </button>
        </div>
      </div>
    </Modal>
  );
}
