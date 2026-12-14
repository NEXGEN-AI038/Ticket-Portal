import { useState } from 'react';
import { Paperclip, X, UserRound } from 'lucide-react';
import { useApp } from '@/store';
import { Modal } from '@/components/Modal';
import type { Priority, Category } from '@/types';
import { PRIORITIES, CATEGORIES, PRIORITY_DOT } from '@/constants';

export function CreateTicketModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (ticketId: string) => void;
}) {
  const { createTicket } = useApp();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<Priority>('Medium');
  const [category, setCategory] = useState<Category>('General Inquiry');
  const [attachments, setAttachments] = useState<{ filename: string; size: string }[]>([]);
  const [onBehalf, setOnBehalf] = useState(false);
  const [obName, setObName] = useState('');
  const [obEmail, setObEmail] = useState('');

  const emailOk = obEmail.trim() === '' || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(obEmail.trim());
  const onBehalfValid = !onBehalf || (obName.trim().length >= 2 && emailOk);

  const reset = () => {
    setOnBehalf(false);
    setObName('');
    setObEmail('');
    setTitle('');
    setDescription('');
    setPriority('Medium');
    setCategory('General Inquiry');
    setAttachments([]);
  };

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!title.trim() || !description.trim() || !onBehalfValid || submitting) return;
    setSubmitting(true);
    setError(null);
    const id = await createTicket({
      title: title.trim(),
      description: description.trim(),
      priority,
      category,
      attachments,
      onBehalfOf: onBehalf ? { name: obName.trim(), email: obEmail.trim() || undefined } : undefined,
    });
    setSubmitting(false);
    if (!id) {
      setError('Could not create the ticket. Please try again.');
      return;
    }
    reset();
    onCreated(id);
  };

  const addMockAttachment = () => {
    const names = ['screenshot.png', 'error-log.txt', 'invoice.pdf', 'config.json'];
    const sizes = ['45 KB', '12 KB', '1.2 MB', '8 KB'];
    const idx = attachments.length % names.length;
    setAttachments((prev) => [...prev, { filename: names[idx], size: sizes[idx] }]);
  };

  return (
    <Modal open={open} onClose={onClose} title="Create New Ticket" size="lg">
      <div className="space-y-4">
        {/* Raised on behalf of */}
        <div className="rounded-lg border border-gray-200 p-3 dark:border-gray-700">
          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 rounded border-gray-300"
              checked={onBehalf}
              onChange={(e) => setOnBehalf(e.target.checked)}
            />
            <span>
              <span className="flex items-center gap-1.5 text-sm font-medium text-gray-800 dark:text-gray-100">
                <UserRound className="h-4 w-4" /> I am raising this on behalf of someone else
              </span>
              <span className="block text-xs text-gray-500 dark:text-gray-400">
                For example a colleague or customer who reported the issue to you.
              </span>
            </span>
          </label>
          {onBehalf && (
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="label">Their name <span className="text-red-500">*</span></label>
                <input
                  className="input"
                  placeholder="e.g. Priya Sharma"
                  maxLength={120}
                  value={obName}
                  onChange={(e) => setObName(e.target.value)}
                />
              </div>
              <div>
                <label className="label">Their email <span className="text-gray-400">(optional)</span></label>
                <input
                  className="input"
                  type="email"
                  placeholder="priya@customer.com"
                  value={obEmail}
                  onChange={(e) => setObEmail(e.target.value)}
                />
                {!emailOk && <p className="mt-1 text-xs text-red-600 dark:text-red-400">Please enter a valid email address.</p>}
              </div>
            </div>
          )}
        </div>

        <div>
          <label className="label">Title <span className="text-red-500">*</span></label>
          <input
            className="input"
            placeholder="Briefly describe the issue..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div>
          <label className="label">Description <span className="text-red-500">*</span></label>
          <textarea
            className="input min-h-[120px] resize-y"
            placeholder="Provide detailed information about your issue..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Priority</label>
            <div className="space-y-1.5">
              {PRIORITIES.map((p) => (
                <button
                  key={p}
                  onClick={() => setPriority(p)}
                  className={`flex w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-sm transition-all ${
                    priority === p
                      ? 'border-brand-500 bg-brand-50 dark:border-brand-500 dark:bg-brand-950/40'
                      : 'border-gray-200 hover:border-gray-300 dark:border-gray-700 dark:hover:border-gray-600'
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${PRIORITY_DOT[p]}`} />
                  <span className="font-medium text-gray-700 dark:text-gray-200">{p}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label">Category</label>
            <select
              className="input"
              value={category}
              onChange={(e) => setCategory(e.target.value as Category)}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Attachments */}
        <div>
          <label className="label">Attachments</label>
          <div className="space-y-2">
            {attachments.map((att, i) => (
              <div
                key={i}
                className="flex items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 dark:border-gray-700 dark:bg-gray-800/50"
              >
                <Paperclip className="h-4 w-4 text-gray-400" />
                <span className="flex-1 text-sm text-gray-700 dark:text-gray-200">{att.filename}</span>
                <span className="text-xs text-gray-400">{att.size}</span>
                <button
                  onClick={() => setAttachments((prev) => prev.filter((_, idx) => idx !== i))}
                  className="text-gray-400 hover:text-red-500"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
            <button
              onClick={addMockAttachment}
              className="btn-secondary w-full text-xs"
            >
              <Paperclip className="h-3.5 w-3.5" />
              Add mock attachment
            </button>
          </div>
        </div>

        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-2">
          <button onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!title.trim() || !description.trim() || !onBehalfValid || submitting}
            className="btn-primary"
          >
            Create Ticket
          </button>
        </div>
      </div>
    </Modal>
  );
}
