import { useState } from 'react';
import { X, Send, Paperclip, Clock, User as UserIcon, Tag, FileText } from 'lucide-react';
import { useApp } from '@/store';
import { Avatar } from '@/components/Avatar';
import { PriorityBadge, StatusBadge } from '@/components/Badges';
import { SlaBadge } from '@/components/SlaBadge';
import { TicketStatusSelect } from '@/components/TicketStatusSelect';
import { TicketSlaPanel } from '@/components/TicketSlaPanel';
import { useNow } from '@/utils/sla';
import { timeAgo } from '@/utils/date';
import type { Priority } from '@/types';
import { PRIORITIES } from '@/constants';

export function TicketDetail({ ticketId }: { ticketId: string }) {
  const {
    tickets,
    profile: currentUser,
    getUserById,
    updateTicketPriority,
    assignTicket,
    addComment,
    companyAgents: agents,
    selectTicket,
  } = useApp();

  const ticket = tickets.find((t) => t.id === ticketId);
  const [commentText, setCommentText] = useState('');
  const now = useNow();

  if (!ticket || !currentUser) return null;

  const author = getUserById(ticket.created_by);
  const assignee = getUserById(ticket.assigned_to);
  const canManage = currentUser.role === 'agent' || currentUser.role === 'admin';
  const canComment = true;

  const handleSubmitComment = () => {
    if (!commentText.trim()) return;
    addComment(ticket.id, commentText.trim());
    setCommentText('');
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div
        className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm animate-fade-in"
        onClick={() => selectTicket(null)}
      />
      <div className="relative z-10 flex h-full w-full max-w-2xl animate-slide-in-right flex-col bg-gray-50 shadow-2xl dark:bg-gray-950">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-gray-200 bg-white px-6 py-4 dark:border-gray-800 dark:bg-gray-900">
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono text-gray-400">#{ticket.id.slice(-4).toUpperCase()}</span>
              <StatusBadge status={ticket.status} />
              <PriorityBadge priority={ticket.priority} />
              <SlaBadge ticket={ticket} now={now} />
            </div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{ticket.title}</h2>
          </div>
          <button
            onClick={() => selectTicket(null)}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800 dark:hover:text-gray-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {/* Meta grid */}
          <div className="mb-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
            <div>
              <p className="mb-1 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-gray-400">
                <UserIcon className="h-3.5 w-3.5" /> Created by
              </p>
              <div className="flex items-center gap-2">
                <Avatar user={author} size="sm" />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-200">
                  {author?.name ?? 'Unknown'}
                </span>
              </div>
            </div>
            <div>
              <p className="mb-1 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-gray-400">
                <Clock className="h-3.5 w-3.5" /> Created
              </p>
              <p className="text-sm text-gray-700 dark:text-gray-200">{timeAgo(ticket.created_at)}</p>
            </div>
            <div>
              <p className="mb-1 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-gray-400">
                <Tag className="h-3.5 w-3.5" /> Category
              </p>
              <p className="text-sm text-gray-700 dark:text-gray-200">{ticket.category}</p>
            </div>
          </div>

          {ticket.on_behalf_of_name && (
            <div className="mb-5 flex items-center gap-2 rounded-lg border border-brand-200 bg-brand-50 px-4 py-3 text-sm dark:border-brand-900 dark:bg-brand-950/20">
              <UserIcon className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400" />
              <p className="text-gray-700 dark:text-gray-200">
                Raised on behalf of <span className="font-semibold">{ticket.on_behalf_of_name}</span>
                {ticket.on_behalf_of_email && (
                  <> · <a className="text-brand-600 hover:underline dark:text-brand-400" href={`mailto:${ticket.on_behalf_of_email}`}>{ticket.on_behalf_of_email}</a></>
                )}
                {author && <span className="text-gray-400"> (logged by {author.name})</span>}
              </p>
            </div>
          )}

          {/* Controls */}
          {canManage && (
            <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="label">Status</label>
                <TicketStatusSelect ticket={ticket} />
              </div>
              <div>
                <label className="label">Priority</label>
                <select
                  className="input"
                  value={ticket.priority}
                  onChange={(e) => updateTicketPriority(ticket.id, e.target.value as Priority)}
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Assigned to</label>
                <select
                  className="input"
                  value={ticket.assigned_to ?? ''}
                  onChange={(e) => assignTicket(ticket.id, e.target.value || null)}
                >
                  <option value="">Unassigned</option>
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Opened / SLA / closure details */}
          <TicketSlaPanel ticket={ticket} now={now} isStaff={canManage} closedBy={getUserById(ticket.closed_by)} />

          {/* Client sees assignee but can't change */}
          {!canManage && assignee && (
            <div className="mb-5 flex items-center gap-2 rounded-lg bg-blue-50 px-4 py-3 dark:bg-blue-950/30">
              <Avatar user={assignee} size="sm" />
              <p className="text-sm text-gray-700 dark:text-gray-200">
                Assigned to <span className="font-medium">{assignee.name}</span>
              </p>
            </div>
          )}

          {/* Description */}
          <div className="mb-6">
            <h3 className="mb-2 text-sm font-semibold text-gray-900 dark:text-white">Description</h3>
            <div className="card p-4">
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-600 dark:text-gray-300">
                {ticket.description}
              </p>
            </div>
          </div>

          {/* Attachments */}
          {ticket.attachments.length > 0 && (
            <div className="mb-6">
              <h3 className="mb-2 text-sm font-semibold text-gray-900 dark:text-white">Attachments</h3>
              <div className="space-y-2">
                {ticket.attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white px-4 py-2.5 dark:border-gray-800 dark:bg-gray-900"
                  >
                    <FileText className="h-5 w-5 text-gray-400" />
                    <span className="flex-1 text-sm text-gray-700 dark:text-gray-200">
                      {att.filename}
                    </span>
                    <span className="text-xs text-gray-400">{att.file_size}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Comments */}
          <div>
            <h3 className="mb-3 text-sm font-semibold text-gray-900 dark:text-white">
              Conversation ({ticket.comments.length})
            </h3>
            {ticket.comments.length === 0 ? (
              <p className="py-6 text-center text-sm text-gray-400">No comments yet. Start the conversation below.</p>
            ) : (
              <div className="space-y-4">
                {ticket.comments.map((comment) => {
                  const cAuthor = getUserById(comment.author_id);
                  const isMe = comment.author_id === currentUser.id;
                  return (
                    <div
                      key={comment.id}
                      className={`flex gap-3 ${isMe ? 'flex-row-reverse' : ''}`}
                    >
                      <Avatar user={cAuthor} size="sm" />
                      <div className={`max-w-[80%] ${isMe ? 'text-right' : ''}`}>
                        <div className="mb-1 flex items-center gap-2">
                          <span className="text-sm font-medium text-gray-900 dark:text-white">
                            {cAuthor?.name ?? 'Unknown'}
                          </span>
                          <span className="text-xs text-gray-400">{timeAgo(comment.created_at)}</span>
                        </div>
                        <div
                          className={`inline-block rounded-xl px-4 py-2.5 text-sm ${
                            isMe
                              ? 'bg-brand-600 text-white'
                              : 'bg-white text-gray-700 dark:bg-gray-900 dark:text-gray-200'
                          } border border-gray-200 dark:border-gray-800`}
                        >
                          <p className="whitespace-pre-wrap text-left leading-relaxed">{comment.content}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Comment input */}
        {canComment && (
          <div className="border-t border-gray-200 bg-white px-6 py-4 dark:border-gray-800 dark:bg-gray-900">
            <div className="flex items-end gap-2">
              <textarea
                className="input min-h-[44px] flex-1 resize-none"
                placeholder="Write a comment..."
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    handleSubmitComment();
                  }
                }}
                rows={2}
              />
              <button
                onClick={handleSubmitComment}
                disabled={!commentText.trim()}
                className="btn-primary !p-2.5"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <button className="btn-ghost !px-2 !py-1 text-xs">
                <Paperclip className="h-3.5 w-3.5" />
                Attach file (mock)
              </button>
              <p className="text-xs text-gray-400">Press Cmd+Enter to send</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
