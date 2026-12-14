import { useState, useMemo } from 'react';
import {
  Search, LayoutGrid, List, MessageCircle, Paperclip, Plus, Inbox, Loader2, PauseCircle,
  CheckCircle2, AlertTriangle, Timer, Gauge, Download, UserX,
} from 'lucide-react';
import { useApp } from '@/store';
import { Avatar } from '@/components/Avatar';
import { PriorityBadge, StatusBadge } from '@/components/Badges';
import { SlaBadge } from '@/components/SlaBadge';
import { CreateTicketModal } from '@/components/CreateTicketModal';
import { timeAgo } from '@/utils/date';
import { computeStats, formatDuration, getSla, isDone, useNow } from '@/utils/sla';
import { exportClosureLog } from '@/utils/exportClosureLog';
import type { Priority, TicketStatus } from '@/types';
import { STATUSES, PRIORITIES, STATUS_DOT, PRIORITY_DOT } from '@/constants';

type Scope = 'all' | 'mine';
type Quick = 'none' | 'open' | 'inProgress' | 'onHold' | 'closed' | 'breached' | 'atRisk' | 'unassigned';

export function AgentView() {
  const { tickets, profile: currentUser, company, selectTicket, getUserById } = useApp();
  const now = useNow();
  const [view, setView] = useState<'kanban' | 'list'>('kanban');
  const [scope, setScope] = useState<Scope>('all');
  const [quick, setQuick] = useState<Quick>('none');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<Priority | 'All'>('All');
  const [showCreate, setShowCreate] = useState(false);

  const companyTickets = useMemo(() => {
    if (!currentUser) return [];
    return tickets.filter((t) => t.company_id === currentUser.company_id);
  }, [tickets, currentUser]);

  // "My tickets" = assigned to the signed-in engineer
  const scoped = useMemo(
    () => (scope === 'mine' ? companyTickets.filter((t) => t.assigned_to === currentUser?.id) : companyTickets),
    [companyTickets, scope, currentUser],
  );

  const stats = useMemo(() => computeStats(scoped, now), [scoped, now]);

  const matchesQuick = (t: (typeof scoped)[number]): boolean => {
    switch (quick) {
      case 'open': return t.status === 'Open';
      case 'inProgress': return t.status === 'In Progress';
      case 'onHold': return t.status === 'On Hold' || t.status === 'Waiting on Customer';
      case 'closed': return isDone(t);
      case 'breached': return !isDone(t) && getSla(t, now).state === 'breached';
      case 'atRisk': return !isDone(t) && getSla(t, now).state === 'at_risk';
      case 'unassigned': return !isDone(t) && !t.assigned_to;
      default: return true;
    }
  };

  const filtered = useMemo(() => {
    const order: Record<Priority, number> = { Urgent: 0, High: 1, Medium: 2, Low: 3 };
    return scoped
      .filter(matchesQuick)
      .filter((t) => (priorityFilter === 'All' ? true : t.priority === priorityFilter))
      .filter(
        (t) =>
          search === '' ||
          t.title.toLowerCase().includes(search.toLowerCase()) ||
          t.description.toLowerCase().includes(search.toLowerCase()),
      )
      .sort((a, b) => {
        // Open work first, most overdue first; finished tickets last
        const da = isDone(a) ? 1 : 0;
        const db = isDone(b) ? 1 : 0;
        if (da !== db) return da - db;
        if (!da) {
          const ra = getSla(a, now).remainingMs ?? Infinity;
          const rb = getSla(b, now).remainingMs ?? Infinity;
          if (ra !== rb) return ra - rb;
        }
        return order[a.priority] - order[b.priority];
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scoped, search, priorityFilter, quick, now]);

  const kanbanColumns = useMemo(() => {
    const cols = Object.fromEntries(STATUSES.map((s) => [s, [] as typeof filtered])) as Record<TicketStatus, typeof filtered>;
    filtered.forEach((t) => cols[t.status].push(t));
    return cols;
  }, [filtered]);

  const cards: {
    id: Quick; label: string; value: string | number; sub: string; icon: typeof Inbox;
    tone: string;
  }[] = [
    { id: 'open', label: 'Open', value: stats.open, sub: 'Waiting to be picked up', icon: Inbox, tone: 'bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-300' },
    { id: 'inProgress', label: 'In Progress', value: stats.inProgress, sub: 'Being worked on', icon: Loader2, tone: 'bg-purple-100 text-purple-600 dark:bg-purple-900/40 dark:text-purple-300' },
    { id: 'onHold', label: 'On Hold', value: stats.onHold, sub: 'On hold / waiting on customer', icon: PauseCircle, tone: 'bg-orange-100 text-orange-600 dark:bg-orange-900/40 dark:text-orange-300' },
    { id: 'closed', label: 'Closed', value: stats.closed, sub: 'Resolved + closed', icon: CheckCircle2, tone: 'bg-green-100 text-green-600 dark:bg-green-900/40 dark:text-green-300' },
    { id: 'breached', label: 'SLA Breached', value: stats.breached, sub: 'Overdue, still open', icon: AlertTriangle, tone: 'bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-300' },
    { id: 'atRisk', label: 'SLA At Risk', value: stats.atRisk, sub: 'Close to the due time', icon: Timer, tone: 'bg-amber-100 text-amber-600 dark:bg-amber-900/40 dark:text-amber-300' },
    { id: 'unassigned', label: 'Unassigned', value: stats.unassigned, sub: 'Active, no engineer yet', icon: UserX, tone: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300' },
  ];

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
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => exportClosureLog(companyTickets, getUserById, company?.name ?? 'company')}
            className="btn-secondary"
            title="Download resolved and closed tickets as CSV"
          >
            <Download className="h-4 w-4" />
            Export closure log
          </button>
          <button onClick={() => setShowCreate(true)} className="btn-primary">
            <Plus className="h-4 w-4" />
            New Ticket
          </button>
        </div>
      </div>

      {/* Scope toggle */}
      <div className="mb-4 inline-flex rounded-lg border border-gray-200 p-0.5 text-sm dark:border-gray-700">
        {([['all', 'All tickets'], ['mine', 'My tickets']] as const).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setScope(id)}
            className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
              scope === id
                ? 'bg-brand-600 text-white'
                : 'text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Stats — click a card to filter the queue */}
      <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.slice(0, 4).map((c) => (
          <StatCard key={c.id} {...c} active={quick === c.id} onClick={() => setQuick(quick === c.id ? 'none' : c.id)} />
        ))}
      </div>
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.slice(4).map((c) => (
          <StatCard key={c.id} {...c} active={quick === c.id} onClick={() => setQuick(quick === c.id ? 'none' : c.id)} />
        ))}
        <div className="card flex items-center gap-3 p-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-300">
            <Gauge className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">SLA Compliance</p>
            <p className="text-xl font-bold text-gray-900 dark:text-white">
              {stats.slaCompliance === null ? '—' : `${stats.slaCompliance}%`}
            </p>
            <p className="truncate text-xs text-gray-400">
              Avg. resolve: {stats.avgResolutionMs === null ? '—' : formatDuration(stats.avgResolutionMs)}
            </p>
          </div>
        </div>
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
        {quick !== 'none' && (
          <button onClick={() => setQuick('none')} className="btn-secondary text-xs">
            Clear card filter ✕
          </button>
        )}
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
                          <div className="mb-2 flex flex-wrap items-center gap-2">
                            <SlaBadge ticket={ticket} now={now} />
                            <span className="text-xs text-gray-400" title={new Date(ticket.created_at).toLocaleString()}>
                              Opened {timeAgo(ticket.created_at)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Avatar user={author} size="sm" />
                              <span className="text-xs text-gray-500 dark:text-gray-400">
                                {ticket.on_behalf_of_name ? `for ${ticket.on_behalf_of_name}` : author?.name.split(' ')[0]}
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
                    {['Ticket', 'Priority', 'Status', 'SLA', 'Opened', 'Closed', 'Created by', 'Assigned'].map((h) => (
                      <th key={h} className="px-4 py-3 text-left font-medium text-gray-500 dark:text-gray-400">{h}</th>
                    ))}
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
                              <p className="text-xs text-gray-400">
                                #{ticket.id.slice(-4).toUpperCase()} · {ticket.service_category ?? ticket.category}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3"><PriorityBadge priority={ticket.priority} /></td>
                        <td className="px-4 py-3"><StatusBadge status={ticket.status} /></td>
                        <td className="px-4 py-3"><SlaBadge ticket={ticket} now={now} /></td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-gray-500 dark:text-gray-400">
                          {new Date(ticket.created_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-gray-500 dark:text-gray-400">
                          {ticket.closed_at || ticket.resolved_at
                            ? new Date((ticket.closed_at ?? ticket.resolved_at) as string).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
                            : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Avatar user={author} size="sm" />
                            <span className="text-xs text-gray-600 dark:text-gray-300">
                              {author?.name.split(' ')[0]}
                              {ticket.on_behalf_of_name && (
                                <span className="block text-gray-400">on behalf of {ticket.on_behalf_of_name}</span>
                              )}
                            </span>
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

function StatCard({
  label, value, sub, icon: Icon, tone, active, onClick,
}: {
  label: string; value: string | number; sub: string; icon: typeof Inbox; tone: string;
  active: boolean; onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`card flex items-center gap-3 p-4 text-left transition-all hover:shadow-md ${
        active ? 'ring-2 ring-brand-500' : ''
      }`}
      title="Click to filter the queue"
    >
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tone}`}>
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">{label}</p>
        <p className="text-xl font-bold text-gray-900 dark:text-white">{value}</p>
        <p className="truncate text-xs text-gray-400">{sub}</p>
      </div>
    </button>
  );
}
