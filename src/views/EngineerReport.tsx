import { useMemo, useState, type ReactNode } from 'react';
import {
  Download, CheckCircle2, XCircle, Gauge, Timer, Hourglass, AlertTriangle, Clock, TicketCheck,
} from 'lucide-react';
import { useApp } from '@/store';
import { Avatar } from '@/components/Avatar';
import { PriorityBadge } from '@/components/Badges';
import { RagBadge, RAG_STYLES } from '@/components/RagBadge';
import { effectiveResolutionMs, formatDuration, getSla, isDone, useNow, SLA_TARGET_MINUTES } from '@/utils/sla';
import {
  PERIOD_LABELS, RAG_THRESHOLDS, UNASSIGNED_KEY, buildEngineerRows, categoryBreakdown, closedInPeriod,
  ownerKey, resolvePeriod, summarize, ticketRag, weeklyTrend, type PeriodKey, type Rag,
} from '@/utils/report';
import { exportEngineerSummary, exportIncidents } from '@/utils/exportEngineerReport';

const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';

const RESULT_LABEL: Record<Rag, string> = { green: 'Met', amber: 'Met · tight', red: 'Not met', none: '—' };

/** Company-admin dashboard: incidents closed and SLA met / not met per engineer, colour-coded Red-Amber-Green. */
export function EngineerReport() {
  const { tickets, profile, company, companyUsers, getUserById, selectTicket } = useApp();
  const now = useNow(60_000);

  const [periodKey, setPeriodKey] = useState<PeriodKey>('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [selected, setSelected] = useState<string | null>(null); // engineer key, null = everyone
  const [visible, setVisible] = useState(15);

  const companyTickets = useMemo(
    () => tickets.filter((t) => t.company_id === profile?.company_id),
    [tickets, profile],
  );

  const period = useMemo(
    () => resolvePeriod(periodKey, now, { from: customFrom, to: customTo }),
    [periodKey, customFrom, customTo, now],
  );
  const periodLabel = useMemo(() => {
    if (periodKey !== 'custom') return PERIOD_LABELS[periodKey];
    const f = (ms: number | null, fallback: string) =>
      ms === null ? fallback : new Date(ms).toLocaleDateString(undefined, { dateStyle: 'medium' });
    return `${f(period.from, 'Beginning')} – ${f(period.to, 'Today')}`;
  }, [periodKey, period]);

  const rows = useMemo(() => buildEngineerRows(companyTickets, companyUsers, period, now), [companyTickets, companyUsers, period, now]);
  const selectedRow = rows.find((r) => r.key === selected) ?? null;

  // Everything below the table follows the selected engineer (or everyone)
  const closed = useMemo(
    () => closedInPeriod(companyTickets, period)
      .filter((t) => (selected ? ownerKey(t) === selected : true))
      .sort((a, b) => (b.resolved_at ?? '').localeCompare(a.resolved_at ?? '')),
    [companyTickets, period, selected],
  );
  const openTickets = useMemo(
    () => companyTickets.filter((t) => !isDone(t) && (selected ? (t.assigned_to ?? UNASSIGNED_KEY) === selected : true)),
    [companyTickets, selected],
  );
  const summary = useMemo(() => summarize(closed, openTickets, now), [closed, openTickets, now]);
  const trend = useMemo(
    () => weeklyTrend(selected ? companyTickets.filter((t) => ownerKey(t) === selected) : companyTickets, now, 8),
    [companyTickets, selected, now],
  );
  const categories = useMemo(() => categoryBreakdown(closed, now), [closed, now]);

  const maxClosed = Math.max(1, ...rows.map((r) => r.closed));
  const maxWeek = Math.max(1, ...trend.map((b) => b.closed));
  const maxCat = Math.max(1, ...categories.map((c) => c.count));
  const scopeLabel = selectedRow ? selectedRow.name : 'All engineers';

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Controls */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Engineer report</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Incidents closed and SLA performance per engineer · <span className="font-medium">{periodLabel}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="label">Period</label>
            <select className="input w-auto" value={periodKey} onChange={(e) => { setPeriodKey(e.target.value as PeriodKey); setVisible(15); }}>
              {(Object.keys(PERIOD_LABELS) as PeriodKey[]).map((k) => (
                <option key={k} value={k}>{PERIOD_LABELS[k]}</option>
              ))}
            </select>
          </div>
          {periodKey === 'custom' && (
            <>
              <div>
                <label className="label">From</label>
                <input className="input w-auto" type="date" value={customFrom} max={customTo || undefined} onChange={(e) => setCustomFrom(e.target.value)} />
              </div>
              <div>
                <label className="label">To</label>
                <input className="input w-auto" type="date" value={customTo} min={customFrom || undefined} onChange={(e) => setCustomTo(e.target.value)} />
              </div>
            </>
          )}
          <button
            className="btn-secondary"
            onClick={() => exportEngineerSummary(rows, periodLabel, company?.name ?? 'company')}
            title="One line per engineer"
          >
            <Download className="h-4 w-4" /> Export summary
          </button>
          <button
            className="btn-secondary"
            onClick={() => exportIncidents(closed, getUserById, `${periodLabel} · ${scopeLabel}`, company?.name ?? 'company', now)}
            title="One line per closed incident, with its RAG colour"
          >
            <Download className="h-4 w-4" /> Export incidents
          </button>
        </div>
      </div>

      {/* RAG legend */}
      <div className="card flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 text-xs text-gray-600 dark:text-gray-300">
        <span className="font-semibold text-gray-800 dark:text-gray-100">RAG key</span>
        <span className="flex items-center gap-1.5"><RagBadge rag="green" /> Engineer ≥ {RAG_THRESHOLDS.green}% SLA met · ticket resolved within SLA</span>
        <span className="flex items-center gap-1.5"><RagBadge rag="amber" /> {RAG_THRESHOLDS.amber}–{RAG_THRESHOLDS.green - 1}% · ticket met but used over 90% of the time</span>
        <span className="flex items-center gap-1.5"><RagBadge rag="red" /> Below {RAG_THRESHOLDS.amber}% · ticket resolved after the SLA</span>
      </div>

      {selectedRow && (
        <div className="flex items-center justify-between rounded-lg border border-brand-200 bg-brand-50 px-4 py-2.5 text-sm dark:border-brand-900 dark:bg-brand-950/20">
          <span className="text-gray-700 dark:text-gray-200">
            Showing details for <span className="font-semibold">{selectedRow.name}</span>
          </span>
          <button className="text-xs font-medium text-brand-600 hover:underline dark:text-brand-400" onClick={() => setSelected(null)}>
            Show all engineers ✕
          </button>
        </div>
      )}

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Incidents closed" value={summary.closed} sub={periodLabel} icon={<TicketCheck className="h-5 w-5" />} tone="bg-brand-100 text-brand-600 dark:bg-brand-950/40 dark:text-brand-300" />
        <Kpi
          label="SLA compliance"
          value={summary.compliance === null ? '—' : `${summary.compliance}%`}
          sub={summary.compliance === null ? 'No closed incidents' : `${summary.met} of ${summary.closed} met`}
          icon={<Gauge className="h-5 w-5" />}
          tone={`${RAG_STYLES[summary.rag].pill}`}
          tint={RAG_STYLES[summary.rag].tint}
          badge={<RagBadge rag={summary.rag} />}
        />
        <Kpi label="SLA met" value={summary.met} sub={summary.nearMiss > 0 ? `${summary.nearMiss} of them tight (amber)` : 'All with time to spare'} icon={<CheckCircle2 className="h-5 w-5" />} tone={RAG_STYLES.green.pill} />
        <Kpi label="SLA not met" value={summary.missed} sub="Resolved after the SLA" icon={<XCircle className="h-5 w-5" />} tone={RAG_STYLES.red.pill} />
        <Kpi label="Avg. time to resolve" value={summary.avgResolutionMs === null ? '—' : formatDuration(summary.avgResolutionMs)} sub="Excluding time on hold" icon={<Timer className="h-5 w-5" />} tone="bg-purple-100 text-purple-600 dark:bg-purple-900/40 dark:text-purple-300" />
        <Kpi label="Hands-on time" value={summary.timeSpentMin === 0 ? '—' : formatDuration(summary.timeSpentMin * 60_000)} sub="Logged when closing tickets" icon={<Hourglass className="h-5 w-5" />} tone="bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300" />
        <Kpi label="Open & overdue" value={summary.openBreached} sub={`of ${summary.openActive} open tickets`} icon={<AlertTriangle className="h-5 w-5" />} tone={summary.openBreached > 0 ? RAG_STYLES.red.pill : RAG_STYLES.none.pill} />
        <Kpi label="Open & at risk" value={summary.openAtRisk} sub="Close to the due time" icon={<Clock className="h-5 w-5" />} tone={summary.openAtRisk > 0 ? RAG_STYLES.amber.pill : RAG_STYLES.none.pill} />
      </div>

      {/* Engineer scorecard table */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-3 dark:border-gray-800">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Engineer scorecard</h3>
          <span className="text-xs text-gray-400">Click a row to drill down</span>
        </div>
        {rows.length === 0 ? (
          <p className="p-6 text-sm text-gray-500">No engineers in this company yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500 dark:border-gray-800 dark:bg-gray-800/50 dark:text-gray-400">
                  <th className="px-4 py-3 font-medium">Engineer</th>
                  <th className="px-3 py-3 font-medium">Closed</th>
                  <th className="px-3 py-3 font-medium">SLA met / not met</th>
                  <th className="px-3 py-3 font-medium">Compliance</th>
                  <th className="px-3 py-3 font-medium">Avg. resolve</th>
                  <th className="px-3 py-3 font-medium">Hands-on</th>
                  <th className="px-3 py-3 font-medium">Open</th>
                  <th className="px-3 py-3 font-medium">Overdue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {rows.map((r) => (
                  <tr
                    key={r.key}
                    onClick={() => { setSelected(selected === r.key ? null : r.key); setVisible(15); }}
                    className={`cursor-pointer transition-colors ${
                      selected === r.key ? 'bg-brand-50 dark:bg-brand-950/20' : 'hover:bg-gray-50 dark:hover:bg-gray-800/50'
                    }`}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar user={getUserById(r.id)} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-gray-900 dark:text-white">{r.name}</p>
                          {r.email && <p className="truncate text-xs text-gray-400">{r.email}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 font-semibold text-gray-900 dark:text-white">{r.closed}</td>
                    <td className="px-3 py-3">
                      <div className="w-44">
                        <SplitBar green={r.met - r.nearMiss} amber={r.nearMiss} red={r.missed} scale={r.closed / maxClosed} />
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          <span className="text-green-700 dark:text-green-400">{r.met} met</span>
                          {' · '}
                          <span className="text-red-700 dark:text-red-400">{r.missed} not met</span>
                          {r.nearMiss > 0 && <span className="text-amber-700 dark:text-amber-400"> · {r.nearMiss} tight</span>}
                        </p>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <RagBadge rag={r.rag} label={r.compliance === null ? 'No data' : `${r.compliance}%`} />
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-gray-600 dark:text-gray-300">
                      {r.avgResolutionMs === null ? '—' : formatDuration(r.avgResolutionMs)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-gray-600 dark:text-gray-300">
                      {r.timeSpentMin === 0 ? '—' : formatDuration(r.timeSpentMin * 60_000)}
                    </td>
                    <td className="px-3 py-3 text-gray-600 dark:text-gray-300">{r.activeAssigned}</td>
                    <td className="px-3 py-3">
                      {r.breachedOpen > 0 ? <RagBadge rag="red" label={`${r.breachedOpen} overdue`} /> : r.atRiskOpen > 0 ? <RagBadge rag="amber" label={`${r.atRiskOpen} at risk`} /> : <span className="text-gray-400">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Closed per week · {scopeLabel}</h3>
          <p className="mb-4 text-xs text-gray-400">Last 8 weeks. Bar colour = that week's SLA compliance (RAG).</p>
          <div className="flex h-36 items-end gap-2">
            {trend.map((b) => (
              <div
                key={b.start}
                className="flex h-full flex-1 flex-col justify-end"
                title={`Week to ${new Date(b.start + 7 * 86_400_000).toLocaleDateString()}: ${b.closed} closed${b.compliance === null ? '' : `, ${b.compliance}% SLA met`}`}
              >
                <span className="mb-1 text-center text-xs text-gray-500 dark:text-gray-400">{b.closed || ''}</span>
                <div
                  className={`w-full rounded-t ${b.closed ? RAG_STYLES[b.rag].bar : 'bg-gray-100 dark:bg-gray-800'}`}
                  style={{ height: `${b.closed ? 6 + Math.round((b.closed / maxWeek) * 84) : 3}px` }}
                />
              </div>
            ))}
          </div>
          <div className="mt-1 flex gap-2">
            {trend.map((b) => (
              <span key={b.start} className="flex-1 text-center text-[10px] text-gray-400">{b.label}</span>
            ))}
          </div>
        </div>

        <div className="card p-5">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Closed by service category · {scopeLabel}</h3>
          <p className="mb-4 text-xs text-gray-400">{periodLabel}. Green = SLA met, red = not met.</p>
          {categories.length === 0 ? (
            <p className="py-6 text-center text-sm text-gray-400">No closed incidents in this period.</p>
          ) : (
            <div className="space-y-3">
              {categories.map((c) => (
                <div key={c.category}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="truncate text-gray-600 dark:text-gray-300">{c.category}</span>
                    <span className="font-medium text-gray-900 dark:text-white">{c.count}</span>
                  </div>
                  <SplitBar green={c.met} amber={0} red={c.missed} scale={c.count / maxCat} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Incident detail */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-3 dark:border-gray-800">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
            Closed incidents · {scopeLabel} <span className="font-normal text-gray-400">({closed.length})</span>
          </h3>
        </div>
        {closed.length === 0 ? (
          <p className="p-6 text-center text-sm text-gray-400">No incidents were closed in this period.</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500 dark:border-gray-800 dark:bg-gray-800/50 dark:text-gray-400">
                    {['Incident', 'Engineer', 'Priority', 'Category', 'Opened', 'Resolved', 'Time to resolve', 'SLA target', 'SLA result', 'Hands-on'].map((h) => (
                      <th key={h} className="px-3 py-3 font-medium first:px-4">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {closed.slice(0, visible).map((t) => {
                    const rag = ticketRag(t, now);
                    const eff = effectiveResolutionMs(t);
                    const target = SLA_TARGET_MINUTES[t.priority];
                    const sla = getSla(t, now);
                    return (
                      <tr
                        key={t.id}
                        onClick={() => selectTicket(t.id)}
                        className="cursor-pointer transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/50"
                      >
                        <td className={`border-l-4 px-4 py-3 ${RAG_STYLES[rag].border}`}>
                          <p className="max-w-[240px] truncate font-medium text-gray-900 dark:text-white">{t.title}</p>
                          <p className="text-xs text-gray-400">#{t.id.slice(-4).toUpperCase()}</p>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-gray-600 dark:text-gray-300">
                          {getUserById(t.closed_by ?? t.assigned_to)?.name ?? 'Unassigned'}
                        </td>
                        <td className="px-3 py-3"><PriorityBadge priority={t.priority} /></td>
                        <td className="px-3 py-3 text-gray-600 dark:text-gray-300">
                          {t.service_category ?? <span className="text-gray-400">—</span>}
                          {t.service_subcategory && <span className="block text-xs text-gray-400">{t.service_subcategory}</span>}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-xs text-gray-500 dark:text-gray-400">{fmtDate(t.created_at)}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-xs text-gray-500 dark:text-gray-400">{fmtDate(t.resolved_at)}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-gray-600 dark:text-gray-300">{eff === null ? '—' : formatDuration(eff)}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-gray-600 dark:text-gray-300">{target ? formatDuration(target * 60_000) : '—'}</td>
                        <td className="px-3 py-3">
                          <RagBadge rag={rag} label={sla.state === 'missed' ? `${RESULT_LABEL.red} (+${formatDuration(-(sla.remainingMs ?? 0))})` : RESULT_LABEL[rag]} />
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-gray-600 dark:text-gray-300">
                          {t.time_spent_minutes === null ? '—' : `${t.time_spent_minutes} min`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {closed.length > visible && (
              <div className="border-t border-gray-100 p-3 text-center dark:border-gray-800">
                <button className="btn-secondary text-xs" onClick={() => setVisible((v) => v + 25)}>
                  Show more ({closed.length - visible} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <p className="text-xs text-gray-400">
        An incident is credited to the engineer who closed it (or, for older tickets, the engineer it was assigned to).
        SLA time excludes periods the ticket was On Hold or Waiting on Customer.
      </p>
    </div>
  );
}

function Kpi({
  label, value, sub, icon, tone, tint, badge,
}: {
  label: string; value: string | number; sub: string; icon: ReactNode; tone: string; tint?: string; badge?: ReactNode;
}) {
  return (
    <div className={`card flex items-start gap-3 p-4 ${tint ?? ''}`}>
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tone}`}>{icon}</span>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">{label}</p>
        <p className="flex items-center gap-2 text-2xl font-bold text-gray-900 dark:text-white">{value}{badge}</p>
        <p className="truncate text-xs text-gray-400">{sub}</p>
      </div>
    </div>
  );
}

/** Green / amber / red segments; `scale` shortens the whole bar relative to the longest one. */
function SplitBar({ green, amber, red, scale }: { green: number; amber: number; red: number; scale: number }) {
  const total = green + amber + red;
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
      {total > 0 && (
        <div className="flex h-full" style={{ width: `${Math.max(8, Math.round(scale * 100))}%` }}>
          {green > 0 && <div className="h-full bg-green-500" style={{ width: `${(green / total) * 100}%` }} title={`${green} met`} />}
          {amber > 0 && <div className="h-full bg-amber-400" style={{ width: `${(amber / total) * 100}%` }} title={`${amber} met, tight`} />}
          {red > 0 && <div className="h-full bg-red-500" style={{ width: `${(red / total) * 100}%` }} title={`${red} not met`} />}
        </div>
      )}
    </div>
  );
}
