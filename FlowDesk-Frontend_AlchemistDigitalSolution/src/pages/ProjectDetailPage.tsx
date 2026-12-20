import React, { useCallback, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Building2, Calendar, CheckCircle2, MessageSquare, Pencil, Plus, Search, Trash2, X, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import { useAsync } from '../hooks/useAsync';
import { usePageTitle } from '../hooks/usePageTitle';
import { Client, Project, Task, TaskStatus, TeamMember } from '../types';
import { DeadlineChip, PriorityBadge, StatusBadge } from '../components/Badges';
import { ProgressBar } from '../components/ui/Progress';
import { Skeleton, SkeletonKanban } from '../components/ui/Skeleton';
import { EmptyState, ErrorState } from '../components/ui/States';
import { ConfirmDialog } from '../components/ui/Modal';
import { inputCls } from '../components/ui/Form';
import { ProjectFormModal } from '../components/ProjectFormModal';
import { TaskFormModal } from '../components/TaskFormModal';
import { TASK_COLUMNS, TaskDetailModal } from '../components/TaskDetailModal';
import { cx, daysUntil, formatCurrency, formatDate, initialsOf, isTaskOverdue, parseISO, todayISO } from '../lib/utils';

interface PageData {
  project: Project;
  tasks: Task[];
  team: TeamMember[];
  clients: Client[];
}

const COLUMN_DOT: Record<TaskStatus, string> = {
  'To Do': 'bg-slate-400',
  'In Progress': 'bg-indigo-500',
  Review: 'bg-amber-500',
  Done: 'bg-emerald-500',
};

/** Start → deadline timeline with a "today" marker */
const TimelineCard: React.FC<{ project: Project }> = ({ project }) => {
  const start = parseISO(project.startDate).getTime();
  const end = parseISO(project.deadline).getTime();
  const now = parseISO(todayISO()).getTime();
  const total = Math.max(1, end - start);
  const elapsed = Math.max(0, Math.min(100, ((now - start) / total) * 100));
  const left = daysUntil(project.deadline);
  const done = project.status === 'Completed';
  const behind = !done && project.progress + 10 < elapsed;
  const overdue = !done && left < 0;

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h2 className="text-sm font-bold">Timeline</h2>
        {done ? (
          <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">Delivered</span>
        ) : overdue ? (
          <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">{Math.abs(left)} days past deadline</span>
        ) : (
          <span className={cx('text-xs font-semibold', behind ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400')}>
            {behind ? 'Behind schedule' : 'On track'} · {left === 0 ? 'due today' : `${left} days left`}
          </span>
        )}
      </div>

      <div className="relative pt-5 pb-1">
        {now >= start && now <= end && !done && (
          <div className="absolute top-0 -translate-x-1/2 flex flex-col items-center" style={{ left: `${elapsed}%` }}>
            <span className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">Today</span>
            <span className="w-px h-2 bg-indigo-500" />
          </div>
        )}
        <div className="relative h-2.5 rounded-full bg-slate-200 dark:bg-slate-700/80 overflow-hidden">
          <div className="absolute inset-y-0 left-0 bg-slate-300 dark:bg-slate-600 rounded-full" style={{ width: `${done ? 100 : elapsed}%` }} />
          <div className={cx('absolute inset-y-0 left-0 rounded-full transition-all duration-500', done ? 'bg-emerald-500' : 'bg-indigo-600')} style={{ width: `${project.progress}%` }} />
        </div>
      </div>
      <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 mt-2">
        <span>Start {formatDate(project.startDate)}</span>
        <span>Deadline {formatDate(project.deadline)}</span>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm bg-indigo-600" /> Work completed ({project.progress}%)</span>
        <span className="inline-flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm bg-slate-300 dark:bg-slate-600" /> Time elapsed ({Math.round(done ? 100 : elapsed)}%)</span>
      </div>
    </div>
  );
};

export const ProjectDetailPage: React.FC = () => {
  const { id = '' } = useParams<{ id: string }>();
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const { data, setData, loading, error, reload } = useAsync<PageData>(async () => {
    const [project, tasks, team, clients] = await Promise.all([
      api.getProjectById(id),
      api.getTasks(id),
      isAdmin ? api.getTeam() : Promise.resolve([] as TeamMember[]),
      isAdmin ? api.getClients() : Promise.resolve([] as Client[]),
    ]);
    return { project, tasks, team, clients };
  }, [id, user?.id]);

  usePageTitle(data?.project.name ?? 'Project');

  // filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | TaskStatus>('All');
  const [priorityFilter, setPriorityFilter] = useState('All');

  // dialogs
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [taskFormOpen, setTaskFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [projectFormOpen, setProjectFormOpen] = useState(false);
  const [confirmTask, setConfirmTask] = useState<Task | null>(null);
  const [confirmProject, setConfirmProject] = useState(false);
  const [busy, setBusy] = useState(false);

  // drag state
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<TaskStatus | null>(null);

  const tasks = data?.tasks ?? [];
  const project = data?.project;
  const selectedTask = tasks.find((t) => t.id === selectedId) ?? null;

  const patchTasks = useCallback(
    (fn: (prev: Task[]) => Task[]) => setData((d) => (d ? { ...d, tasks: fn(d.tasks) } : d)),
    [setData]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter(
      (t) =>
        (!q || t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q) || t.assignee.toLowerCase().includes(q)) &&
        (statusFilter === 'All' || t.status === statusFilter) &&
        (priorityFilter === 'All' || t.priority === priorityFilter)
    );
  }, [tasks, search, statusFilter, priorityFilter]);

  const filtersActive = !!search || statusFilter !== 'All' || priorityFilter !== 'All';
  const clearFilters = () => { setSearch(''); setStatusFilter('All'); setPriorityFilter('All'); };
  const visibleColumns = statusFilter === 'All' ? TASK_COLUMNS : [statusFilter];

  /** Optimistic status change with rollback if the API call fails */
  const moveTask = async (taskId: string, status: TaskStatus) => {
    if (!isAdmin) return;
    const prev = tasks.find((t) => t.id === taskId);
    if (!prev || prev.status === status) return;
    patchTasks((p) => p.map((t) => (t.id === taskId ? { ...t, status } : t)));
    try {
      await api.updateTaskStatus(taskId, status);
      showToast(`Moved to ${status}`, 'info');
    } catch (err) {
      patchTasks((p) => p.map((t) => (t.id === taskId ? { ...t, status: prev.status } : t)));
      showToast(err instanceof Error ? err.message : 'Could not update task status', 'error');
    }
  };

  const handleTaskSaved = (t: Task, isNew: boolean) =>
    patchTasks((p) => (isNew ? [t, ...p] : p.map((x) => (x.id === t.id ? t : x))));

  const deleteTask = async () => {
    if (!confirmTask) return;
    setBusy(true);
    try {
      await api.deleteTask(confirmTask.id);
      patchTasks((p) => p.filter((t) => t.id !== confirmTask.id));
      if (selectedId === confirmTask.id) setSelectedId(null);
      showToast('Task deleted', 'success');
      setConfirmTask(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete task', 'error');
    } finally {
      setBusy(false);
    }
  };

  const deleteProject = async () => {
    if (!project) return;
    setBusy(true);
    try {
      await api.deleteProject(project.id);
      showToast('Project deleted', 'success');
      navigate('/projects', { replace: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete project', 'error');
      setBusy(false);
    }
  };

  /* ------------------------------ states ------------------------------ */

  if (loading && !data) {
    return (
      <div className="space-y-6" aria-busy="true">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-8 w-2/3" />
        <div className="grid lg:grid-cols-3 gap-4"><Skeleton className="h-36 lg:col-span-1" /><Skeleton className="h-36 lg:col-span-2" /></div>
        <SkeletonKanban />
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="space-y-4">
        <Link to="/projects" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600"><ArrowLeft className="w-3.5 h-3.5" /> Back to Projects</Link>
        <ErrorState message={error ?? 'Project not found.'} onRetry={() => reload()} />
      </div>
    );
  }

  const today = todayISO();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="min-w-0">
          <Link to="/projects" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 mb-2">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Projects
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight">{project.name}</h1>
            <StatusBadge status={project.status} />
            <PriorityBadge priority={project.priority} />
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5 max-w-3xl">{project.description}</p>
          <div className="flex flex-wrap gap-x-5 gap-y-1 mt-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5"><Building2 className="w-3.5 h-3.5" /> {project.clientName}</span>
            <span className="inline-flex items-center gap-1.5"><Wallet className="w-3.5 h-3.5" /> {formatCurrency(project.budget, true)} budget</span>
            <span className="inline-flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> {formatDate(project.startDate)} → {formatDate(project.deadline)}</span>
            <DeadlineChip date={project.deadline} done={project.status === 'Completed'} />
          </div>
        </div>
        {isAdmin && (
          <div className="flex flex-wrap gap-2 shrink-0">
            <button onClick={() => setProjectFormOpen(true)} className="btn-secondary"><Pencil className="w-4 h-4" /> Edit project</button>
            <button onClick={() => setConfirmProject(true)} className="btn-secondary !text-rose-600 dark:!text-rose-400" aria-label="Delete project"><Trash2 className="w-4 h-4" /></button>
            <button onClick={() => { setEditingTask(null); setTaskFormOpen(true); }} className="btn-primary"><Plus className="w-4 h-4" /> Add Task</button>
          </div>
        )}
      </div>

      {/* Overall progress + timeline + milestones */}
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="card p-5">
          <h2 className="text-sm font-bold mb-3">Overall Progress</h2>
          <div className="flex items-end gap-2 mb-3">
            <span className="text-4xl font-extrabold tracking-tight">{project.progress}%</span>
            <span className="text-xs text-slate-500 dark:text-slate-400 pb-1.5">
              {project.milestones.filter((m) => m.completed).length}/{project.milestones.length} milestones done
            </span>
          </div>
          <ProgressBar value={project.progress} size="md" tone={project.progress >= 100 ? 'success' : 'brand'} label="Overall project progress" />
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-3">
            {tasks.filter((t) => t.status === 'Done').length} of {tasks.length} tasks completed
          </p>
        </div>
        <div className="lg:col-span-2"><TimelineCard project={project} /></div>
      </div>

      <div className="card p-5">
        <h2 className="text-sm font-bold mb-4">Project Milestones</h2>
        {project.milestones.length === 0 ? (
          <p className="text-sm text-slate-500">No milestones defined yet.</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {project.milestones.map((m, i) => {
              const late = !m.completed && m.dueDate < today;
              return (
                <div key={m.id} className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-semibold"><span className="text-slate-400 mr-1">{i + 1}.</span>{m.title}</span>
                    {m.completed && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" aria-label="Completed" />}
                    {late && <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" aria-label="Overdue" />}
                  </div>
                  <ProgressBar value={m.progress} tone={m.completed ? 'success' : late ? 'warn' : 'brand'} label={`${m.title} progress`} />
                  <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                    <span className="font-semibold">{m.progress}%</span>
                    <span className={late ? 'text-rose-600 dark:text-rose-400 font-medium' : ''}>{late ? 'Overdue · ' : 'Due '}{formatDate(m.dueDate)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Kanban */}
      <section aria-labelledby="board-title">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-3">
          <div>
            <h2 id="board-title" className="text-base font-bold">Kanban Task Board</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isAdmin ? 'Drag cards between columns, or use the status dropdown on touch screens.' : 'Read-only view — open a task to read details and comment.'}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2" role="search">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tasks…" aria-label="Search tasks"
                className={`${inputCls()} !py-2 pl-9 sm:w-52 !bg-white dark:!bg-slate-900`} />
            </div>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as 'All' | TaskStatus)} aria-label="Filter tasks by status" className={`${inputCls()} !py-2 sm:w-40 !bg-white dark:!bg-slate-900`}>
              <option value="All">All statuses</option>
              {TASK_COLUMNS.map((c) => <option key={c}>{c}</option>)}
            </select>
            <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} aria-label="Filter tasks by priority" className={`${inputCls()} !py-2 sm:w-40 !bg-white dark:!bg-slate-900`}>
              <option value="All">All priorities</option>
              <option>Low</option><option>Medium</option><option>High</option><option>Urgent</option>
            </select>
          </div>
        </div>

        {tasks.length === 0 ? (
          <EmptyState
            icon={<MessageSquare className="w-6 h-6" />}
            title="No tasks yet"
            description={isAdmin ? 'Add the first task to start using the Kanban board.' : 'Tasks will appear here once your agency adds them.'}
            action={isAdmin ? <button onClick={() => { setEditingTask(null); setTaskFormOpen(true); }} className="btn-primary"><Plus className="w-4 h-4" /> Add task</button> : undefined}
          />
        ) : (
          <>
            {filtersActive && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-3" aria-live="polite">
                Showing {filtered.length} of {tasks.length} tasks
                <button onClick={clearFilters} className="ml-2 inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-medium hover:underline"><X className="w-3 h-3" /> Clear filters</button>
              </p>
            )}
            <div className={cx('grid grid-cols-1 gap-4', visibleColumns.length > 1 ? 'md:grid-cols-2 xl:grid-cols-4' : 'md:grid-cols-2 xl:grid-cols-3')}>
              {visibleColumns.map((col) => {
                const colTasks = filtered.filter((t) => t.status === col);
                const isOver = overCol === col && dragId !== null;
                return (
                  <div
                    key={col}
                    onDragOver={(e) => { if (isAdmin) { e.preventDefault(); setOverCol(col); } }}
                    onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOverCol(null); }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const taskId = e.dataTransfer.getData('text/plain') || dragId;
                      setOverCol(null);
                      setDragId(null);
                      if (taskId) moveTask(taskId, col);
                    }}
                    aria-label={`${col} column`}
                    className={cx(
                      'rounded-2xl p-3.5 min-h-[220px] border transition-colors',
                      isOver
                        ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-400 border-dashed'
                        : 'bg-slate-100/80 dark:bg-slate-900/70 border-slate-200/80 dark:border-slate-800'
                    )}
                  >
                    <div className="flex items-center justify-between mb-3 px-1">
                      <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                        <i className={`w-2 h-2 rounded-full ${COLUMN_DOT[col]}`} /> {col}
                      </span>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300">{colTasks.length}</span>
                    </div>

                    <div className="space-y-3">
                      {colTasks.map((task) => {
                        const overdue = isTaskOverdue(task);
                        return (
                          <div
                            key={task.id}
                            draggable={isAdmin}
                            onDragStart={(e) => { e.dataTransfer.setData('text/plain', task.id); e.dataTransfer.effectAllowed = 'move'; setDragId(task.id); }}
                            onDragEnd={() => { setDragId(null); setOverCol(null); }}
                            className={cx(
                              'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm hover:border-indigo-400 dark:hover:border-indigo-700 transition',
                              isAdmin && 'cursor-grab active:cursor-grabbing',
                              dragId === task.id && 'kanban-dragging'
                            )}
                          >
                            <div
                              role="button"
                              tabIndex={0}
                              aria-label={`Open task: ${task.title}`}
                              onClick={() => setSelectedId(task.id)}
                              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedId(task.id); } }}
                              className="w-full text-left p-3.5 pb-3 rounded-xl cursor-pointer"
                            >
                              <div className="flex items-center justify-between gap-2 mb-2">
                                <PriorityBadge priority={task.priority} />
                                <span className={cx('text-[11px] font-medium', overdue ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500')}>
                                  {overdue ? 'Overdue · ' : ''}{formatDate(task.dueDate)}
                                </span>
                              </div>
                              <h4 className="text-sm font-semibold mb-3 leading-snug">{task.title}</h4>
                              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                                <span className="inline-flex items-center gap-1.5 min-w-0">
                                  <span className="w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[9px] font-bold flex items-center justify-center shrink-0">{initialsOf(task.assignee)}</span>
                                  <span className="truncate">{task.assignee}</span>
                                </span>
                                <span className="inline-flex items-center gap-1 shrink-0"><MessageSquare className="w-3.5 h-3.5" /> {task.comments.length}</span>
                              </div>
                            </div>
                            {isAdmin && (
                              <div className="px-3.5 pb-3">
                                <select
                                  value={task.status}
                                  onChange={(e) => moveTask(task.id, e.target.value as TaskStatus)}
                                  aria-label={`Change status of ${task.title}`}
                                  className="w-full text-xs px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                                >
                                  {TASK_COLUMNS.map((c) => <option key={c}>{c}</option>)}
                                </select>
                              </div>
                            )}
                          </div>
                        );
                      })}
                      {colTasks.length === 0 && (
                        <div className="text-center py-8 text-xs text-slate-400 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl">
                          {filtersActive ? 'No matching tasks' : isAdmin ? 'Drop tasks here' : 'Nothing here yet'}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Dialogs */}
      <TaskDetailModal
        task={selectedTask}
        onClose={() => setSelectedId(null)}
        onStatusChange={moveTask}
        onTaskUpdated={(t) => patchTasks((p) => p.map((x) => (x.id === t.id ? t : x)))}
        onEdit={(t) => { setEditingTask(t); setTaskFormOpen(true); }}
        onDelete={(t) => setConfirmTask(t)}
      />

      {isAdmin && (
        <>
          <TaskFormModal open={taskFormOpen} onClose={() => setTaskFormOpen(false)} onSaved={handleTaskSaved} projectId={project.id} team={data?.team ?? []} task={editingTask} />
          <ProjectFormModal open={projectFormOpen} onClose={() => setProjectFormOpen(false)} onSaved={(p) => setData((d) => (d ? { ...d, project: p } : d))} clients={data?.clients ?? []} project={project} />
          <ConfirmDialog open={!!confirmTask} title="Delete task?" message={`“${confirmTask?.title}” and its comments will be permanently removed.`} busy={busy} onConfirm={deleteTask} onCancel={() => setConfirmTask(null)} />
          <ConfirmDialog open={confirmProject} title="Delete project?" message={`“${project.name}” and all of its tasks will be permanently removed. Invoices are kept.`} busy={busy} onConfirm={deleteProject} onCancel={() => setConfirmProject(false)} />
        </>
      )}
    </div>
  );
};
