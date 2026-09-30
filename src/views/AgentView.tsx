import { useState, useMemo } from 'react';
import { Search, LayoutGrid, List, MessageCircle, Paperclip, Plus } from 'lucide-react';
import { useApp } from '@/store';
import { Avatar } from '@/components/Avatar';
import { PriorityBadge, StatusBadge } from '@/components/Badges';
import { CreateTicketModal } from '@/components/CreateTicketModal';
import { timeAgo } from '@/utils/date';
import type { Priority, TicketStatus } from '@/types';
import { STATUSES, PRIORITIES, STATUS_COLORS, PRIORITY_DOT } from '@/constants';

export function AgentView() {
  const { tickets, profile: currentUser, company, selectTicket, getUserById } = useApp();
  const [view, setView] = useState<'kanban' | 'list'>('kanban');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<Priority | 'All'>('All');
  const [showCreate, setShowCreate] = useState(false);

  const companyTickets = useMemo(() => {
    if (!currentUser) return [];
    return tickets.filter((t) => t.company_id === currentUser.company_id);
  }, [tickets, currentUser]);

  const filtered = useMemo(() => {
    return companyTickets
      .filter((t) => (priorityFilter === 'All' ? true : t.priority === priorityFilter))
      .filter(
        (t) =>
          search === '' ||
          t.title.toLowerCase().includes(search.toLowerCase()) ||
          t.description.toLowerCase().includes(search.toLowerCase()),
      )
      .sort((a, b) => {
        const order: Record<Priority, number> = { Urgent: 0, High: 1, Medium: 2, Low: 3 };
        return order[a.priority] - order[b.priority];
      });
  }, [companyTickets, search, priorityFilter]);

  const kanbanColumns = useMemo(() => {
    const cols: Record<TicketStatus, typeof filtered> = {
      Open: [],
      'In Progress': [],
      'Waiting on Customer': [],
      Resolved: [],
      Closed: [],
    };
    filtered.forEach((t) => cols[t.status].push(t));
    return cols;
  }, [filtered]);

  return (
    <div className="mx-auto max-w-7xl">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Support Queue</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Manage and respond to tickets across {company?.name ?? 'your company'}
          </p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn-primary">
          <Plus className="h-4 w-4" />
          New Ticket
        </button>
      </div>

      {/* Toolbar */}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            className="input pl-10"
            placeholder="Search tickets..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input w-auto"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as Priority | 'All')}
        >
          <option value="All">All Priorities</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
        <div className="flex rounded-lg border border-gray-200 dark:border-gray-700">
          <button
            onClick={() => setView('kanban')}
            className={`rounded-l-lg px-3 py-2 ${
              view === 'kanban'
                ? 'bg-brand-600 text-white'
                : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800'
            }`}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            onClick={() => setView('list')}
            className={`rounded-r-lg px-3 py-2 ${
              view === 'list'
                ? 'bg-brand-600 text-white'
                : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800'
            }`}
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Kanban view */}
      {view === 'kanban' && (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {STATUSES.map((status) => {
            const columnTickets = kanbanColumns[status];
            return (
              <div key={status} className="w-72 shrink-0">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${STATUS_DOT[status]}`} />
                    <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200">{status}</h3>
                  </div>
                  <span className="badge bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400">
                    {columnTickets.length}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {columnTickets.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-gray-200 py-8 text-center text-xs text-gray-400 dark:border-gray-800">
                      No tickets
                    </div>
                  ) : (
                    columnTickets.map((ticket) => {
                      const assignee = getUserById(ticket.assigned_to);
                      const author = getUserById(ticket.created_by);
                      return (
                        <button
                          key={ticket.id}
                          onClick={() => selectTicket(ticket.id)}
                          className="card group w-full p-3 text-left transition-all hover:border-brand-300 hover:shadow-md dark:hover:border-brand-700"
                        >
                          <div className="mb-2 flex items-center justify-between">
                            <span className="text-xs font-mono text-gray-400">
                              #{ticket.id.slice(-4).toUpperCase()}
                            </span>
                            <PriorityBadge priority={ticket.priority} />
                          </div>
                          <h4 className="mb-1.5 text-sm font-medium text-gray-900 transition-colors group-hover:text-brand-600 dark:text-white dark:group-hover:text-brand-400">
                            {ticket.title}
                          </h4>
                          <p className="line-clamp-2 mb-2 text-xs text-gray-500 dark:text-gray-400">
                            {ticket.description}
                          </p>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Avatar user={author} size="sm" />
                              <span className="text-xs text-gray-500 dark:text-gray-400">
                                {author?.name.split(' ')[0]}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              {ticket.comments.length > 0 && (
                                <span className="flex items-center gap-1 text-xs text-gray-400">
                                  <MessageCircle className="h-3 w-3" />
                                  {ticket.comments.length}
                                </span>
                              )}
                              {ticket.attachments.length > 0 && (
                                <span className="flex items-center gap-1 text-xs text-gray-400">
                                  <Paperclip className="h-3 w-3" />
                                </span>
                              )}
                              {assignee && <Avatar user={assignee} size="sm" />}
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* List view */}
      {view === 'list' && (
        <div className="card overflow-hidden">
          {filtered.length === 0 ? (
            <div className="py-16 text-center text-sm text-gray-400">No tickets match your filters.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-800/50">
                    <th className="px-4 py-3 text-left font-medium text-gray-500 dark:text-gray-400">Ticket</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500 dark:text-gray-400">Priority</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500 dark:text-gray-400">Status</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500 dark:text-gray-400">Created by</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500 dark:text-gray-400">Assigned</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500 dark:text-gray-400">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {filtered.map((ticket) => {
                    const author = getUserById(ticket.created_by);
                    const assignee = getUserById(ticket.assigned_to);
                    return (
                      <tr
                        key={ticket.id}
                        onClick={() => selectTicket(ticket.id)}
                        className="cursor-pointer transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/50"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span className={`h-2 w-2 shrink-0 rounded-full ${PRIORITY_DOT[ticket.priority]}`} />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-gray-900 dark:text-white">{ticket.title}</p>
                              <p className="text-xs text-gray-400">#{ticket.id.slice(-4).toUpperCase()} · {ticket.category}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3"><PriorityBadge priority={ticket.priority} /></td>
                        <td className="px-4 py-3"><StatusBadge status={ticket.status} /></td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Avatar user={author} size="sm" />
                            <span className="text-xs text-gray-600 dark:text-gray-300">{author?.name.split(' ')[0]}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {assignee ? (
                            <div className="flex items-center gap-2">
                              <Avatar user={assignee} size="sm" />
                              <span className="text-xs text-gray-600 dark:text-gray-300">{assignee.name.split(' ')[0]}</span>
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400">Unassigned</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-400">{timeAgo(ticket.updated_at)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <CreateTicketModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={(id) => {
          setShowCreate(false);
          selectTicket(id);
        }}
      />
    </div>
  );
}

const STATUS_DOT: Record<TicketStatus, string> = {
  Open: 'bg-blue-500',
  'In Progress': 'bg-purple-500',
  'Waiting on Customer': 'bg-amber-500',
  Resolved: 'bg-green-500',
  Closed: 'bg-gray-400',
};
