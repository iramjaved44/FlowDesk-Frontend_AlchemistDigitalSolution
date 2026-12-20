import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { FolderKanban, CheckSquare, AlertCircle, DollarSign, ArrowUpRight, CalendarClock, Receipt, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { useAsync } from '../hooks/useAsync';
import { usePageTitle } from '../hooks/usePageTitle';
import { Client, Invoice, Project, Task, TaskStatus } from '../types';
import { ClientDashboard } from './ClientDashboard';
import { SkeletonCard, Skeleton } from '../components/ui/Skeleton';
import { DeadlineChip, StatusBadge } from '../components/Badges';
import { ProgressBar } from '../components/ui/Progress';
import { BarDatum, DonutChart, RevenueBarChart } from '../components/ui/Charts';
import { EmptyState, ErrorState } from '../components/ui/States';
import { calcInvoiceTotals, computeDashboardStats, daysUntil, effectiveInvoiceStatus, formatCurrency, formatDate, parseISO } from '../lib/utils';

interface DashData {
  projects: Project[];
  tasks: Task[];
  invoices: Invoice[];
  clients: Client[];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Invoiced totals for the last 6 months, split into paid vs outstanding */
const buildRevenueSeries = (invoices: Invoice[]): BarDatum[] => {
  const sent = invoices.filter((i) => i.status !== 'Draft');
  const latest = sent.reduce((m, i) => (i.issueDate > m ? i.issueDate : m), '');
  const now = new Date();
  const anchor = latest && parseISO(latest) > now ? parseISO(latest) : now; // never hide newer data
  const out: BarDatum[] = [];
  for (let k = 5; k >= 0; k--) {
    const d = new Date(anchor.getFullYear(), anchor.getMonth() - k, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const inMonth = sent.filter((i) => i.issueDate.startsWith(key));
    const sumBy = (pred: (s: string) => boolean) =>
      inMonth.filter((i) => pred(effectiveInvoiceStatus(i))).reduce((s, i) => s + calcInvoiceTotals(i).total, 0);
    out.push({ label: MONTHS[d.getMonth()], paid: sumBy((s) => s === 'Paid'), outstanding: sumBy((s) => s !== 'Paid') });
  }
  return out;
};

const STATUS_COLORS: Record<string, string> = {
  Active: '#6366f1',
  'In Review': '#f59e0b',
  Completed: '#10b981',
  'On Hold': '#94a3b8',
};

const TASK_COLORS: Record<TaskStatus, string> = {
  'To Do': 'bg-slate-400',
  'In Progress': 'bg-indigo-500',
  Review: 'bg-amber-500',
  Done: 'bg-emerald-500',
};

const KpiCard: React.FC<{ label: string; value: React.ReactNode; sub: React.ReactNode; icon: React.ReactNode; accent?: string }> = ({
  label, value, sub, icon, accent = '',
}) => (
  <div className="card p-5">
    <div className="flex items-center justify-between mb-3">
      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</span>
      {icon}
    </div>
    <p className={`text-2xl font-bold tracking-tight ${accent}`}>{value}</p>
    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{sub}</p>
  </div>
);

const AdminDashboard: React.FC = () => {
  usePageTitle('Dashboard');
  const { user } = useAuth();
  const isAdmin = true;

  const { data, loading, error, reload } = useAsync<DashData>(async () => {
    const [projects, tasks, invoices, clients] = await Promise.all([api.getProjects(), api.getTasks(), api.getInvoices(), api.getClients()]);
    return { projects, tasks, invoices, clients };
  }, [user?.id]);

  const view = useMemo(() => {
    if (!data) return null;
    const stats = computeDashboardStats(data.projects, data.tasks, data.invoices);
    const revenue = buildRevenueSeries(data.invoices);
    const statusCounts = (['Active', 'In Review', 'Completed', 'On Hold'] as const).map((s) => ({
      label: s,
      value: data.projects.filter((p) => p.status === s).length,
      color: STATUS_COLORS[s],
    }));
    const taskCounts = (['To Do', 'In Progress', 'Review', 'Done'] as TaskStatus[]).map((s) => ({
      status: s,
      count: data.tasks.filter((t) => t.status === s).length,
    }));
    const upcoming = data.projects
      .filter((p) => p.status !== 'Completed')
      .sort((a, b) => a.deadline.localeCompare(b.deadline))
      .slice(0, 4);
    const overdueInvoices = data.invoices
      .filter((i) => effectiveInvoiceStatus(i) === 'Overdue')
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    return { stats, revenue, statusCounts, taskCounts, upcoming, overdueInvoices };
  }, [data]);

  const monthYear = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Welcome back, {user?.name.split(' ')[0]}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Here is your {isAdmin ? 'agency overview' : 'project summary'} for {monthYear}.
          </p>
        </div>
        <Link to="/projects" className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
          View all projects <ArrowUpRight className="w-4 h-4" />
        </Link>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => reload()} />
      ) : (
        <>
          {/* KPI cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
            {loading || !view ? (
              Array.from({ length: 5 }).map((_, i) => <SkeletonCard key={i} />)
            ) : (
              <>
                <KpiCard
                  label="Total Clients"
                  value={data!.clients.length}
                  sub={`${data!.clients.filter((c) => c.status === 'Active').length} active accounts`}
                  icon={<Users className="w-4 h-4 text-sky-600 dark:text-sky-400" />}
                />
                <KpiCard
                  label="Active Projects"
                  value={view.stats.activeProjects}
                  sub={`${data!.projects.length} total ${isAdmin ? 'across all clients' : 'assigned to you'}`}
                  icon={<FolderKanban className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />}
                />
                <KpiCard
                  label="Pending Tasks"
                  value={view.stats.pendingTasks}
                  sub={`${data!.tasks.filter((t) => t.status === 'Review').length} waiting in review`}
                  icon={<CheckSquare className="w-4 h-4 text-violet-600 dark:text-violet-400" />}
                />
                <KpiCard
                  label="Overdue Invoices"
                  value={view.stats.overdueInvoices}
                  accent={view.stats.overdueInvoices ? 'text-rose-600 dark:text-rose-400' : ''}
                  sub={view.stats.overdueInvoices ? `${formatCurrency(view.stats.overdueAmount, true)} requires attention` : 'All invoices on track'}
                  icon={<AlertCircle className="w-4 h-4 text-rose-500" />}
                />
                <KpiCard
                  label={isAdmin ? 'Total Revenue' : 'Total Paid'}
                  value={formatCurrency(view.stats.totalRevenue, true)}
                  sub={<span className="text-emerald-600 dark:text-emerald-400">{formatCurrency(view.stats.outstandingBalance, true)} outstanding balance</span>}
                  icon={<DollarSign className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
                />
              </>
            )}
          </div>

          {/* Charts row */}
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 card p-5 sm:p-6">
              <h2 className="text-base font-bold">{isAdmin ? 'Revenue Overview' : 'Billing Overview'}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">Invoiced totals per month (incl. tax), last 6 months</p>
              {loading || !view ? <Skeleton className="h-52 w-full" /> : <RevenueBarChart data={view.revenue} />}
            </div>

            <div className="card p-5 sm:p-6">
              <h2 className="text-base font-bold">Projects by Status</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">Current portfolio health</p>
              {loading || !view ? <Skeleton className="h-36 w-full" /> : <DonutChart data={view.statusCounts} centerLabel="projects" />}
            </div>
          </div>

          {/* Bottom row */}
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="card p-5 sm:p-6">
              <h2 className="text-base font-bold mb-4">Task Pipeline</h2>
              {loading || !view ? (
                <Skeleton className="h-32 w-full" />
              ) : data!.tasks.length === 0 ? (
                <p className="text-sm text-slate-500">No tasks yet.</p>
              ) : (
                <ul className="space-y-3.5">
                  {view.taskCounts.map(({ status, count }) => (
                    <li key={status}>
                      <div className="flex justify-between text-xs font-medium mb-1.5">
                        <span>{status}</span>
                        <span className="text-slate-500">{count}</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className={`h-full rounded-full ${TASK_COLORS[status]} transition-all duration-500`} style={{ width: `${(count / data!.tasks.length) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="card p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold">Upcoming Deadlines</h2>
                <CalendarClock className="w-4 h-4 text-slate-400" />
              </div>
              {loading || !view ? (
                <Skeleton className="h-32 w-full" />
              ) : view.upcoming.length === 0 ? (
                <EmptyState className="!p-6 border-0" icon={<FolderKanban className="w-5 h-5" />} title="No open projects" description={isAdmin ? 'Create a project to get started.' : 'Nothing assigned to you yet.'} />
              ) : (
                <div className="space-y-3">
                  {view.upcoming.map((p) => (
                    <Link key={p.id} to={`/projects/${p.id}`} className="block p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-800 transition">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-sm font-semibold truncate">{p.name}</span>
                        <StatusBadge status={p.status} />
                      </div>
                      <ProgressBar value={p.progress} label={`${p.name} progress`} />
                      <div className="flex items-center justify-between mt-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>Due {formatDate(p.deadline)}</span>
                        <DeadlineChip date={p.deadline} />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="card p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold">Needs Attention</h2>
                <Receipt className="w-4 h-4 text-slate-400" />
              </div>
              {loading || !view ? (
                <Skeleton className="h-32 w-full" />
              ) : view.overdueInvoices.length === 0 ? (
                <EmptyState className="!p-6 border-0" icon={<Receipt className="w-5 h-5" />} title="You're all caught up" description="No overdue invoices right now." />
              ) : (
                <div className="space-y-3">
                  {view.overdueInvoices.slice(0, 4).map((inv) => (
                    <Link key={inv.id} to={`/invoices/${inv.id}`} className="block p-3 rounded-xl border border-rose-100 dark:border-rose-950 bg-rose-50/40 dark:bg-rose-950/20 hover:border-rose-300 transition">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold">{inv.invoiceNumber}</span>
                        <span className="text-sm font-bold">{formatCurrency(calcInvoiceTotals(inv).total)}</span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
                        {inv.clientCompany} · {Math.abs(daysUntil(inv.dueDate))} days overdue
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export const DashboardPage: React.FC = () => {
  const { isAdmin } = useAuth();
  // Admin and Client get different dashboards: agency-wide metrics vs. "my projects, tasks and invoices"
  return isAdmin ? <AdminDashboard /> : <ClientDashboard />;
};
