import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckSquare, DollarSign, FileText, FolderKanban, Milestone as MilestoneIcon, ArrowUpRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { useAsync } from '../hooks/useAsync';
import { usePageTitle } from '../hooks/usePageTitle';
import { Invoice, Project, Task } from '../types';
import { DeadlineChip, PriorityBadge, StatusBadge } from '../components/Badges';
import { ProgressBar } from '../components/ui/Progress';
import { Skeleton, SkeletonCard } from '../components/ui/Skeleton';
import { EmptyState, ErrorState } from '../components/ui/States';
import { calcInvoiceTotals, computeDashboardStats, effectiveInvoiceStatus, formatCurrency, formatDate } from '../lib/utils';

interface Data {
  projects: Project[];
  tasks: Task[];
  invoices: Invoice[];
}

const Card: React.FC<{ title: string; action?: React.ReactNode; children: React.ReactNode }> = ({ title, action, children }) => (
  <section className="card p-5 sm:p-6">
    <div className="flex items-center justify-between mb-4">
      <h2 className="text-base font-bold">{title}</h2>
      {action}
    </div>
    {children}
  </section>
);

/** Client dashboard: only *their* projects, tasks, milestones and invoices — no agency-wide data */
export const ClientDashboard: React.FC = () => {
  usePageTitle('My Dashboard');
  const { user } = useAuth();
  const { data, loading, error, reload } = useAsync<Data>(async () => {
    const [projects, tasks, invoices] = await Promise.all([api.getProjects(), api.getTasks(), api.getInvoices()]);
    return { projects, tasks, invoices };
  }, [user?.id]);

  const view = useMemo(() => {
    if (!data) return null;
    const stats = computeDashboardStats(data.projects, data.tasks, data.invoices);
    const projectName = (id: string) => data.projects.find((p) => p.id === id)?.name ?? '';
    const openTasks = data.tasks.filter((t) => t.status !== 'Done').sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const milestones = data.projects
      .filter((p) => p.status !== 'Completed')
      .flatMap((p) => p.milestones.filter((m) => !m.completed).map((m) => ({ ...m, project: p.name, projectId: p.id })))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 4);
    const invoices = [...data.invoices].sort((a, b) => b.issueDate.localeCompare(a.issueDate)).slice(0, 4);
    return { stats, projectName, openTasks, milestones, invoices };
  }, [data]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Welcome, {user?.name.split(' ')[0]}</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Everything about your projects with FlowDesk — progress, tasks and invoices.</p>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => reload()} />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {loading || !view ? (
              Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
            ) : (
              <>
                {[
                  { l: 'My Active Projects', v: view.stats.activeProjects, s: `${data!.projects.length} in total`, i: <FolderKanban className="w-4 h-4 text-indigo-600" /> },
                  { l: 'My Open Tasks', v: view.stats.pendingTasks, s: `${data!.tasks.filter((t) => t.status === 'Review').length} waiting for your review`, i: <CheckSquare className="w-4 h-4 text-violet-600" /> },
                  { l: 'Balance Due', v: formatCurrency(view.stats.outstandingBalance, true), s: view.stats.overdueInvoices ? `${view.stats.overdueInvoices} overdue invoice(s)` : 'Nothing overdue', i: <AlertCircle className={`w-4 h-4 ${view.stats.overdueInvoices ? 'text-rose-500' : 'text-slate-400'}`} />, tone: view.stats.overdueInvoices ? 'text-rose-600 dark:text-rose-400' : '' },
                  { l: 'Total Paid', v: formatCurrency(view.stats.totalRevenue, true), s: 'Across all paid invoices', i: <DollarSign className="w-4 h-4 text-emerald-600" /> },
                ].map((k) => (
                  <div key={k.l} className="card p-5">
                    <div className="flex items-center justify-between mb-3"><span className="text-xs font-medium text-slate-500 dark:text-slate-400">{k.l}</span>{k.i}</div>
                    <p className={`text-2xl font-bold tracking-tight ${k.tone ?? ''}`}>{k.v}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{k.s}</p>
                  </div>
                ))}
              </>
            )}
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <Card title="My Projects" action={<Link to="/projects" className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">All projects <ArrowUpRight className="w-4 h-4" /></Link>}>
                {loading || !view ? <Skeleton className="h-40 w-full" /> : data!.projects.length === 0 ? (
                  <EmptyState className="border-0 !p-6" icon={<FolderKanban className="w-5 h-5" />} title="No projects assigned yet" description="Your agency will assign projects to you here." />
                ) : (
                  <div className="space-y-3">
                    {data!.projects.map((p) => (
                      <Link key={p.id} to={`/projects/${p.id}`} className="block p-4 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-800 transition">
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="font-semibold truncate">{p.name}</span>
                          <StatusBadge status={p.status} />
                        </div>
                        <ProgressBar value={p.progress} label={`${p.name} progress`} />
                        <div className="flex items-center justify-between mt-2 text-xs text-slate-500 dark:text-slate-400">
                          <span>{p.progress}% complete · due {formatDate(p.deadline)}</span>
                          <DeadlineChip date={p.deadline} done={p.status === 'Completed'} />
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </Card>
            </div>

            <Card title="Upcoming Milestones" action={<MilestoneIcon className="w-4 h-4 text-slate-400" />}>
              {loading || !view ? <Skeleton className="h-40 w-full" /> : view.milestones.length === 0 ? (
                <p className="text-sm text-slate-500">No open milestones.</p>
              ) : (
                <ul className="space-y-4">
                  {view.milestones.map((m) => (
                    <li key={m.id}>
                      <Link to={`/projects/${m.projectId}`} className="block">
                        <div className="flex justify-between text-sm font-medium gap-2"><span className="truncate">{m.title}</span><span className="text-xs text-slate-500 shrink-0">{m.progress}%</span></div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mb-1.5 truncate">{m.project} · due {formatDate(m.dueDate)}</p>
                        <ProgressBar value={m.progress} label={m.title} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <Card title="My Tasks">
              {loading || !view ? <Skeleton className="h-40 w-full" /> : view.openTasks.length === 0 ? (
                <EmptyState className="border-0 !p-6" icon={<CheckSquare className="w-5 h-5" />} title="No open tasks" description="You’re all caught up." />
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {view.openTasks.slice(0, 6).map((t) => (
                    <li key={t.id}>
                      <Link to={`/projects/${t.projectId}`} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{t.title}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{view.projectName(t.projectId)} · {t.status}</p>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0"><PriorityBadge priority={t.priority} /><DeadlineChip date={t.dueDate} /></div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card title="My Invoices" action={<Link to="/invoices" className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">All invoices <ArrowUpRight className="w-4 h-4" /></Link>}>
              {loading || !view ? <Skeleton className="h-40 w-full" /> : view.invoices.length === 0 ? (
                <EmptyState className="border-0 !p-6" icon={<FileText className="w-5 h-5" />} title="No invoices yet" description="Invoices from your agency will appear here." />
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {view.invoices.map((inv) => (
                    <li key={inv.id}>
                      <Link to={`/invoices/${inv.id}`} className="flex items-center justify-between gap-3 py-3">
                        <div>
                          <p className="text-sm font-semibold">{inv.invoiceNumber}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">Due {formatDate(inv.dueDate)}</p>
                        </div>
                        <div className="text-right"><p className="text-sm font-bold tabular-nums">{formatCurrency(calcInvoiceTotals(inv).total)}</p><StatusBadge status={effectiveInvoiceStatus(inv)} /></div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
};
