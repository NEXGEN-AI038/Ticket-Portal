import { useState, useMemo } from 'react';
import { Plus, Search, Inbox, MessageCircle, Clock, Paperclip } from 'lucide-react';
import { useApp } from '@/store';
import { Avatar } from '@/components/Avatar';
import { PriorityBadge, StatusBadge } from '@/components/Badges';
import { CreateTicketModal } from '@/components/CreateTicketModal';
import { timeAgo } from '@/utils/date';
import type { TicketStatus } from '@/types';
import { STATUSES } from '@/constants';

export function ClientView() {
  const { tickets, profile: currentUser, selectTicket, getUserById } = useApp();
  const [showCreate, setShowCreate] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<TicketStatus | 'All'>('All');

  const myTickets = useMemo(() => {
    if (!currentUser) return [];
    return tickets
      .filter((t) => t.company_id === currentUser.company_id && t.created_by === currentUser.id)
      .filter((t) => (statusFilter === 'All' ? true : t.status === statusFilter))
      .filter(
        (t) =>
          search === '' ||
          t.title.toLowerCase().includes(search.toLowerCase()) ||
          t.description.toLowerCase().includes(search.toLowerCase()),
      )
      .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
  }, [tickets, currentUser, search, statusFilter]);

  const stats = useMemo(() => {
    const all = tickets.filter(
      (t) => currentUser && t.company_id === currentUser.company_id && t.created_by === currentUser.id,
    );
    return {
      total: all.length,
      open: all.filter((t) => t.status === 'Open' || t.status === 'In Progress').length,
      waiting: all.filter((t) => t.status === 'Waiting on Customer').length,
      resolved: all.filter((t) => t.status === 'Resolved' || t.status === 'Closed').length,
    };
  }, [tickets, currentUser]);

  return (
    <div className="mx-auto max-w-5xl">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">My Tickets</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Track and manage your support requests
          </p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn-primary">
          <Plus className="h-4 w-4" />
          New Ticket
        </button>
      </div>

      {/* Stats */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Total" value={stats.total} icon={Inbox} color="text-gray-600 dark:text-gray-300" bg="bg-gray-100 dark:bg-gray-800" />
        <StatCard label="Active" value={stats.open} icon={Clock} color="text-blue-600 dark:text-blue-400" bg="bg-blue-100 dark:bg-blue-950/40" />
        <StatCard label="Needs Reply" value={stats.waiting} icon={MessageCircle} color="text-amber-600 dark:text-amber-400" bg="bg-amber-100 dark:bg-amber-950/40" />
        <StatCard label="Resolved" value={stats.resolved} icon={Inbox} color="text-green-600 dark:text-green-400" bg="bg-green-100 dark:bg-green-950/40" />
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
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
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as TicketStatus | 'All')}
        >
          <option value="All">All Statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {/* Ticket list */}
      {myTickets.length === 0 ? (
        <div className="card flex flex-col items-center justify-center py-16 text-center">
          <Inbox className="mb-4 h-12 w-12 text-gray-300 dark:text-gray-700" />
          <p className="text-sm font-medium text-gray-600 dark:text-gray-300">No tickets found</p>
          <p className="mt-1 text-sm text-gray-400">
            {search || statusFilter !== 'All'
              ? 'Try adjusting your filters.'
              : 'Click "New Ticket" to create your first support request.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {myTickets.map((ticket) => {
            const assignee = getUserById(ticket.assigned_to);
            return (
              <button
                key={ticket.id}
                onClick={() => selectTicket(ticket.id)}
                className="card group w-full p-4 text-left transition-all hover:border-brand-300 hover:shadow-md dark:hover:border-brand-700"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono text-gray-400">
                        #{ticket.id.slice(-4).toUpperCase()}
                      </span>
                      <StatusBadge status={ticket.status} />
                      <PriorityBadge priority={ticket.priority} />
                      <span className="badge bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                        {ticket.category}
                      </span>
                    </div>
                    <h3 className="mb-1 font-semibold text-gray-900 transition-colors group-hover:text-brand-600 dark:text-white dark:group-hover:text-brand-400">
                      {ticket.title}
                    </h3>
                    <p className="line-clamp-1 text-sm text-gray-500 dark:text-gray-400">
                      {ticket.description}
                    </p>
                    {ticket.on_behalf_of_name && (
                      <p className="mt-1 text-xs text-brand-600 dark:text-brand-400">
                        Raised on behalf of {ticket.on_behalf_of_name}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    {assignee ? (
                      <div className="flex items-center gap-2">
                        <Avatar user={assignee} size="sm" />
                        <span className="hidden text-xs text-gray-500 dark:text-gray-400 sm:inline">
                          {assignee.name}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-gray-400">Unassigned</span>
                    )}
                    <span className="text-xs text-gray-400">{timeAgo(ticket.updated_at)}</span>
                  </div>
                </div>
                {(ticket.comments.length > 0 || ticket.attachments.length > 0) && (
                  <div className="mt-3 flex items-center gap-4 border-t border-gray-100 pt-3 dark:border-gray-800">
                    {ticket.comments.length > 0 && (
                      <span className="flex items-center gap-1.5 text-xs text-gray-400">
                        <MessageCircle className="h-3.5 w-3.5" />
                        {ticket.comments.length} {ticket.comments.length === 1 ? 'comment' : 'comments'}
                      </span>
                    )}
                    {ticket.attachments.length > 0 && (
                      <span className="flex items-center gap-1.5 text-xs text-gray-400">
                        <Paperclip className="h-3.5 w-3.5" />
                        {ticket.attachments.length}
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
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
  label,
  value,
  icon: Icon,
  color,
  bg,
}: {
  label: string;
  value: number;
  icon: typeof Inbox;
  color: string;
  bg: string;
}) {
  return (
    <div className="card flex items-center gap-3 p-4">
      <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${bg}`}>
        <Icon className={`h-5 w-5 ${color}`} />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
        <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
      </div>
    </div>
  );
}
