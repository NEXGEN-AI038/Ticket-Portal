import { useState, useMemo, useEffect } from 'react';
import {
  Users, TicketCheck, Clock, TrendingUp, AlertCircle, CheckCircle2,
  UserPlus, Trash2, Search, Download, BarChart3,
} from 'lucide-react';
import { useApp } from '@/store';
import { Avatar } from '@/components/Avatar';
import { PriorityBadge } from '@/components/Badges';
import { Modal } from '@/components/Modal';
import { TicketStatusSelect } from '@/components/TicketStatusSelect';
import { PendingInvitations } from '@/components/PendingInvitations';
import { EngineerReport } from '@/views/EngineerReport';
import { exportClosureLog } from '@/utils/exportClosureLog';
import { timeAgo } from '@/utils/date';
import type { Role } from '@/types';

type AdminTab = 'metrics' | 'tickets' | 'users' | 'report';

export function AdminView({ activeView, onNavigate }: { activeView: string; onNavigate: (view: string) => void }) {
  const {
    tickets, profile: currentUser, company: currentCompany, selectTicket, getUserById,
    companyUsers, companyAgents: agents, assignTicket, addUser, removeUser,
  } = useApp();
  const [tab, setTab] = useState<AdminTab>(activeView === 'users' ? 'users' : activeView === 'report' ? 'report' : 'metrics');
  const [inviteRefresh, setInviteRefresh] = useState(0);

  // Keep the in-page tabs in sync with the sidebar (Dashboard / Users / Engineer Report)
  useEffect(() => {
    if (activeView === 'users') setTab('users');
    else if (activeView === 'report') setTab('report');
    else setTab((prev) => (prev === 'users' || prev === 'report' ? 'metrics' : prev));
  }, [activeView]);
  const [showAddUser, setShowAddUser] = useState(false);
  const [search, setSearch] = useState('');

  const companyTickets = useMemo(() => {
    if (!currentUser) return [];
    return tickets.filter((t) => t.company_id === currentUser.company_id);
  }, [tickets, currentUser]);


  // Metrics
  const metrics = useMemo(() => {
    const open = companyTickets.filter((t) => t.status !== 'Resolved' && t.status !== 'Closed').length;
    const resolved = companyTickets.filter((t) => t.status === 'Resolved' || t.status === 'Closed').length;
    const unassigned = companyTickets.filter((t) => !t.assigned_to).length;
    const urgent = companyTickets.filter((t) => t.priority === 'Urgent' && t.status !== 'Closed' && t.status !== 'Resolved').length;

    // Average first response time (mock: time from creation to first agent comment)
    let totalResponseMs = 0;
    let responseCount = 0;
    companyTickets.forEach((t) => {
      const firstAgentComment = t.comments.find((c) => {
        const author = companyUsers.find((u) => u.id === c.author_id);
        return author && (author.role === 'agent' || author.role === 'admin');
      });
      if (firstAgentComment) {
        totalResponseMs += new Date(firstAgentComment.created_at).getTime() - new Date(t.created_at).getTime();
        responseCount++;
      }
    });
    const avgResponseHours = responseCount > 0 ? totalResponseMs / responseCount / 3600_000 : 0;

    // By priority
    const byPriority = {
      Urgent: companyTickets.filter((t) => t.priority === 'Urgent').length,
      High: companyTickets.filter((t) => t.priority === 'High').length,
      Medium: companyTickets.filter((t) => t.priority === 'Medium').length,
      Low: companyTickets.filter((t) => t.priority === 'Low').length,
    };

    // By status
    const byStatus = {
      Open: companyTickets.filter((t) => t.status === 'Open').length,
      'In Progress': companyTickets.filter((t) => t.status === 'In Progress').length,
      'On Hold': companyTickets.filter((t) => t.status === 'On Hold').length,
      'Waiting on Customer': companyTickets.filter((t) => t.status === 'Waiting on Customer').length,
      Resolved: companyTickets.filter((t) => t.status === 'Resolved').length,
      Closed: companyTickets.filter((t) => t.status === 'Closed').length,
    };

    return {
      total: companyTickets.length,
      open,
      resolved,
      unassigned,
      urgent,
      avgResponseHours,
      byPriority,
      byStatus,
      resolutionRate: companyTickets.length > 0 ? Math.round((resolved / companyTickets.length) * 100) : 0,
    };
  }, [companyTickets, companyUsers]);

  const filteredTickets = useMemo(() => {
    return companyTickets
      .filter(
        (t) =>
          search === '' ||
          t.title.toLowerCase().includes(search.toLowerCase()) ||
          t.description.toLowerCase().includes(search.toLowerCase()),
      )
      .sort((a, b) => {
        const order: Record<string, number> = { Urgent: 0, High: 1, Medium: 2, Low: 3 };
        return order[a.priority] - order[b.priority];
      });
  }, [companyTickets, search]);

  const navItems: { id: AdminTab; label: string; icon: typeof Users }[] = [
    { id: 'metrics', label: 'Metrics', icon: TrendingUp },
    { id: 'tickets', label: 'All Tickets', icon: TicketCheck },
    { id: 'users', label: 'User Management', icon: Users },
    { id: 'report', label: 'Engineer Report', icon: BarChart3 },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Admin Dashboard</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {currentCompany?.name} — overview, ticket assignment, and team management
        </p>
      </div>

      {/* Tabs */}
      <div className="mb-6 flex gap-1 border-b border-gray-200 dark:border-gray-800">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => { setTab(item.id); onNavigate(item.id === 'users' ? 'users' : item.id === 'report' ? 'report' : 'main'); }}
              className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'border-brand-600 text-brand-600 dark:border-brand-400 dark:text-brand-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Metrics tab */}
      {tab === 'metrics' && (
        <div className="space-y-6 animate-fade-in">
          {/* Stat cards */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <MetricCard label="Total Tickets" value={metrics.total} icon={TicketCheck} color="text-brand-600 dark:text-brand-400" bg="bg-brand-100 dark:bg-brand-950/40" />
            <MetricCard label="Open / Active" value={metrics.open} icon={Clock} color="text-blue-600 dark:text-blue-400" bg="bg-blue-100 dark:bg-blue-950/40" />
            <MetricCard label="Resolved" value={metrics.resolved} icon={CheckCircle2} color="text-green-600 dark:text-green-400" bg="bg-green-100 dark:bg-green-950/40" />
            <MetricCard label="Unassigned" value={metrics.unassigned} icon={AlertCircle} color="text-amber-600 dark:text-amber-400" bg="bg-amber-100 dark:bg-amber-950/40" />
          </div>

          {/* Response time + resolution rate */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="card p-5">
              <div className="mb-1 flex items-center gap-2 text-gray-500 dark:text-gray-400">
                <Clock className="h-4 w-4" />
                <span className="text-sm font-medium">Avg. Response Time</span>
              </div>
              <p className="text-3xl font-bold text-gray-900 dark:text-white">
                {metrics.avgResponseHours > 0
                  ? `${metrics.avgResponseHours.toFixed(1)}h`
                  : '—'}
              </p>
              <p className="mt-1 text-xs text-gray-400">From ticket creation to first agent reply</p>
            </div>
            <div className="card p-5">
              <div className="mb-1 flex items-center gap-2 text-gray-500 dark:text-gray-400">
                <TrendingUp className="h-4 w-4" />
                <span className="text-sm font-medium">Resolution Rate</span>
              </div>
              <p className="text-3xl font-bold text-gray-900 dark:text-white">{metrics.resolutionRate}%</p>
              <div className="mt-2 h-2 w-full rounded-full bg-gray-100 dark:bg-gray-800">
                <div
                  className="h-2 rounded-full bg-green-500 transition-all"
                  style={{ width: `${metrics.resolutionRate}%` }}
                />
              </div>
            </div>
            <div className="card p-5">
              <div className="mb-1 flex items-center gap-2 text-gray-500 dark:text-gray-400">
                <AlertCircle className="h-4 w-4" />
                <span className="text-sm font-medium">Urgent Open</span>
              </div>
              <p className="text-3xl font-bold text-gray-900 dark:text-white">{metrics.urgent}</p>
              <p className="mt-1 text-xs text-gray-400">Urgent tickets not yet resolved</p>
            </div>
          </div>

          {/* Breakdowns */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* By Priority */}
            <div className="card p-5">
              <h3 className="mb-4 text-sm font-semibold text-gray-900 dark:text-white">Tickets by Priority</h3>
              <div className="space-y-3">
                {(['Urgent', 'High', 'Medium', 'Low'] as const).map((p) => {
                  const count = metrics.byPriority[p];
                  const pct = metrics.total > 0 ? (count / metrics.total) * 100 : 0;
                  const barColors: Record<string, string> = {
                    Urgent: 'bg-red-500',
                    High: 'bg-amber-500',
                    Medium: 'bg-blue-500',
                    Low: 'bg-gray-400',
                  };
                  return (
                    <div key={p}>
                      <div className="mb-1 flex items-center justify-between text-sm">
                        <span className="text-gray-600 dark:text-gray-300">{p}</span>
                        <span className="font-medium text-gray-900 dark:text-white">{count}</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-gray-100 dark:bg-gray-800">
                        <div className={`h-2 rounded-full ${barColors[p]} transition-all`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* By Status */}
            <div className="card p-5">
              <h3 className="mb-4 text-sm font-semibold text-gray-900 dark:text-white">Tickets by Status</h3>
              <div className="space-y-3">
                {(['Open', 'In Progress', 'On Hold', 'Waiting on Customer', 'Resolved', 'Closed'] as const).map((s) => {
                  const count = metrics.byStatus[s];
                  const pct = metrics.total > 0 ? (count / metrics.total) * 100 : 0;
                  const barColors: Record<string, string> = {
                    Open: 'bg-blue-500',
                    'In Progress': 'bg-purple-500',
                    'On Hold': 'bg-orange-500',
                    'Waiting on Customer': 'bg-amber-500',
                    Resolved: 'bg-green-500',
                    Closed: 'bg-gray-400',
                  };
                  return (
                    <div key={s}>
                      <div className="mb-1 flex items-center justify-between text-sm">
                        <span className="text-gray-600 dark:text-gray-300">{s}</span>
                        <span className="font-medium text-gray-900 dark:text-white">{count}</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-gray-100 dark:bg-gray-800">
                        <div className={`h-2 rounded-full ${barColors[s]} transition-all`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Agent workload */}
          <div className="card p-5">
            <h3 className="mb-4 text-sm font-semibold text-gray-900 dark:text-white">Agent Workload</h3>
            <div className="space-y-3">
              {agents.map((agent) => {
                const assigned = companyTickets.filter((t) => t.assigned_to === agent.id);
                const agentOpen = assigned.filter((t) => t.status !== 'Resolved' && t.status !== 'Closed').length;
                return (
                  <div key={agent.id} className="flex items-center gap-4 rounded-lg border border-gray-200 p-3 dark:border-gray-800">
                    <Avatar user={agent} size="md" />
                    <div className="flex-1">
                      <p className="font-medium text-gray-900 dark:text-white">{agent.name}</p>
                      <p className="text-xs text-gray-400">{agent.email}</p>
                    </div>
                    <div className="flex gap-4 text-center">
                      <div>
                        <p className="text-lg font-bold text-gray-900 dark:text-white">{assigned.length}</p>
                        <p className="text-xs text-gray-400">Total</p>
                      </div>
                      <div>
                        <p className="text-lg font-bold text-blue-600 dark:text-blue-400">{agentOpen}</p>
                        <p className="text-xs text-gray-400">Active</p>
                      </div>
                    </div>
                  </div>
                );
              })}
              {agents.length === 0 && (
                <p className="py-4 text-center text-sm text-gray-400">No agents in this company.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tickets tab */}
      {tab === 'tickets' && (
        <div className="animate-fade-in">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="relative min-w-[200px] flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                className="input pl-10"
                placeholder="Search tickets..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <button
              onClick={() => exportClosureLog(companyTickets, getUserById, currentCompany?.name ?? 'company')}
              className="btn-secondary"
              title="Download resolved and closed tickets as CSV"
            >
              <Download className="h-4 w-4" />
              Export closure log
            </button>
          </div>
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-800/50">
                    <th className="px-4 py-3 text-left font-medium text-gray-500 dark:text-gray-400">Ticket</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500 dark:text-gray-400">Priority</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500 dark:text-gray-400">Status</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500 dark:text-gray-400">Assign Agent</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500 dark:text-gray-400">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {filteredTickets.map((ticket) => {
                    const author = getUserById(ticket.created_by);
                    return (
                      <tr
                        key={ticket.id}
                        className="cursor-pointer transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/50"
                      >
                        <td className="px-4 py-3" onClick={() => selectTicket(ticket.id)}>
                          <div className="flex items-center gap-2">
                            <span className={`h-2 w-2 shrink-0 rounded-full ${
                              ticket.priority === 'Urgent' ? 'bg-red-500' :
                              ticket.priority === 'High' ? 'bg-amber-500' :
                              ticket.priority === 'Medium' ? 'bg-blue-500' : 'bg-gray-400'
                            }`} />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-gray-900 dark:text-white">{ticket.title}</p>
                              <p className="text-xs text-gray-400">
                                #{ticket.id.slice(-4).toUpperCase()} · {ticket.category} · by {author?.name}{ticket.on_behalf_of_name ? ` · on behalf of ${ticket.on_behalf_of_name}` : ''}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3"><PriorityBadge priority={ticket.priority} /></td>
                        <td className="px-4 py-3">
                          <TicketStatusSelect ticket={ticket} className="input !py-1 !text-xs w-auto" />
                        </td>
                        <td className="px-4 py-3">
                          <select
                            className="input !py-1 !text-xs w-auto"
                            value={ticket.assigned_to ?? ''}
                            onChange={(e) => assignTicket(ticket.id, e.target.value || null)}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <option value="">Unassigned</option>
                            {agents.map((a) => (
                              <option key={a.id} value={a.id}>{a.name}</option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-400">{timeAgo(ticket.updated_at)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Users tab */}
      {tab === 'report' && <EngineerReport />}

      {tab === 'users' && (
        <div className="animate-fade-in">
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {companyUsers.length} users in {currentCompany?.name}
            </p>
            <button onClick={() => setShowAddUser(true)} className="btn-primary">
              <UserPlus className="h-4 w-4" />
              Invite User
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {companyUsers.map((user) => {
              const userTickets = companyTickets.filter((t) => t.created_by === user.id);
              return (
                <div key={user.id} className="card p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <Avatar user={user} size="lg" />
                      <div>
                        <p className="font-semibold text-gray-900 dark:text-white">{user.name}</p>
                        <p className="text-xs text-gray-400">{user.email}</p>
                      </div>
                    </div>
                    {user.id !== currentUser?.id && (
                      <button
                        onClick={() => removeUser(user.id)}
                        className="rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30 dark:hover:text-red-400"
                        title="Remove user"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <RoleBadge role={user.role} />
                    {userTickets.length > 0 && (
                      <span className="badge bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                        {userTickets.length} tickets
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'users' && <PendingInvitations refreshKey={inviteRefresh} />}

      <AddUserModal
        open={showAddUser}
        onClose={() => setShowAddUser(false)}
        onAdd={async (d) => {
          const res = await addUser(d);
          setInviteRefresh((n) => n + 1);
          return res;
        }}
      />
    </div>
  );
}

function MetricCard({
  label, value, icon: Icon, color, bg,
}: {
  label: string; value: number; icon: typeof Users; color: string; bg: string;
}) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">{label}</p>
          <p className="mt-1 text-3xl font-bold text-gray-900 dark:text-white">{value}</p>
        </div>
        <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${bg}`}>
          <Icon className={`h-6 w-6 ${color}`} />
        </div>
      </div>
    </div>
  );
}

function RoleBadge({ role }: { role: Role }) {
  const config: Record<Role, { label: string; class: string }> = {
    admin: { label: 'Admin', class: 'bg-brand-100 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300' },
    agent: { label: 'Agent', class: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' },
    client: { label: 'Client', class: 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300' },
  };
  return <span className={`badge ${config[role].class}`}>{config[role].label}</span>;
}

function AddUserModal({
  open, onClose, onAdd,
}: {
  open: boolean; onClose: () => void;
  onAdd: (data: { email: string; role: Role; name?: string }) => Promise<{ error: string | null; result?: 'added' | 'invited'; emailError?: string | null }>;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('client');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const handleClose = () => {
    setName('');
    setEmail('');
    setRole('client');
    setError(null);
    setNotice(null);
    onClose();
  };

  const handleSubmit = async () => {
    if (!email.trim() || saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    const sent = email.trim();
    const { error: addError, result, emailError } = await onAdd({ email: sent, role, name: name.trim() || undefined });
    setSaving(false);
    if (addError) {
      setError(addError);
      return;
    }
    if (result === 'added') {
      handleClose();
      return;
    }
    setName('');
    setEmail('');
    setNotice(
      emailError
        ? { ok: false, text: `The invitation is saved, but the e-mail could not be sent: ${emailError} You can retry with "Resend e-mail" under Pending invitations.` }
        : { ok: true, text: `Invitation e-mail sent to ${sent}. They open the link, choose a password, and join your team.` },
    );
  };

  return (
    <Modal open={open} onClose={handleClose} title="Invite User" size="md">
      <div className="space-y-4">
        <div>
          <label className="label">Name <span className="text-gray-400">(optional)</span></label>
          <input className="input" placeholder="Jane Doe" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="label">Email</label>
          <input className="input" type="email" placeholder="jane@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label className="label">Role</label>
          <select className="input" value={role} onChange={(e) => setRole(e.target.value as Role)}>
            <option value="client">Client / Customer</option>
            <option value="agent">Support Agent / Engineer</option>
            <option value="admin">Company Admin</option>
          </select>
        </div>
        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        {notice && (
          <p className={`text-sm ${notice.ok ? 'text-green-700 dark:text-green-400' : 'text-amber-700 dark:text-amber-400'}`}>{notice.text}</p>
        )}
        <div className="flex justify-end gap-3 pt-2">
          <button onClick={handleClose} className="btn-secondary">Close</button>
          <button onClick={handleSubmit} disabled={!email.trim() || saving} className="btn-primary">
            <UserPlus className="h-4 w-4" />
            {saving ? 'Sending…' : 'Send Invite'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
