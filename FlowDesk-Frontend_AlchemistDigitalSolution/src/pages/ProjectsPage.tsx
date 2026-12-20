import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Plus, Calendar, FolderKanban, X, Pencil } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { useAsync } from '../hooks/useAsync';
import { usePageTitle } from '../hooks/usePageTitle';
import { Client, Project } from '../types';
import { DeadlineChip, PriorityBadge, StatusBadge } from '../components/Badges';
import { SkeletonProjectCard } from '../components/ui/Skeleton';
import { EmptyState, ErrorState } from '../components/ui/States';
import { ProgressBar } from '../components/ui/Progress';
import { ProjectFormModal } from '../components/ProjectFormModal';
import { inputCls } from '../components/ui/Form';
import { formatCurrency, formatDate } from '../lib/utils';

export const ProjectsPage: React.FC = () => {
  usePageTitle('Projects');
  const { user, isAdmin } = useAuth();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);

  const { data, loading, error, reload } = useAsync<{ projects: Project[]; clients: Client[] }>(async () => {
    const [projects, clients] = await Promise.all([api.getProjects(), isAdmin ? api.getClients() : Promise.resolve([] as Client[])]);
    return { projects, clients };
  }, [user?.id]);

  const projects = data?.projects ?? [];
  const clients = data?.clients ?? [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter(
      (p) =>
        (!q || p.name.toLowerCase().includes(q) || p.clientName.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)) &&
        (statusFilter === 'All' || p.status === statusFilter) &&
        (priorityFilter === 'All' || p.priority === priorityFilter)
    );
  }, [projects, search, statusFilter, priorityFilter]);

  const filtersActive = !!search || statusFilter !== 'All' || priorityFilter !== 'All';
  const clearFilters = () => {
    setSearch('');
    setStatusFilter('All');
    setPriorityFilter('All');
  };

  const openCreate = () => { setEditing(null); setFormOpen(true); };
  const openEdit = (p: Project) => { setEditing(p); setFormOpen(true); };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{isAdmin ? 'Projects' : 'My Projects'}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Track milestones, timelines, and Kanban boards.</p>
        </div>
        {isAdmin && (
          <button onClick={openCreate} className="btn-primary self-start sm:self-auto">
            <Plus className="w-4 h-4" /> New Project
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3" role="search">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects or clients…"
            aria-label="Search projects"
            className={`${inputCls()} pl-10 !bg-white dark:!bg-slate-900`}
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status" className={`${inputCls()} sm:w-44 !bg-white dark:!bg-slate-900`}>
          <option value="All">All Statuses</option>
          <option>Active</option><option>In Review</option><option>Completed</option><option>On Hold</option>
        </select>
        <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} aria-label="Filter by priority" className={`${inputCls()} sm:w-44 !bg-white dark:!bg-slate-900`}>
          <option value="All">All Priorities</option>
          <option>Low</option><option>Medium</option><option>High</option><option>Urgent</option>
        </select>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => reload()} />
      ) : loading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => <SkeletonProjectCard key={i} />)}
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="w-6 h-6" />}
          title={isAdmin ? 'No projects yet' : 'No projects assigned yet'}
          description={isAdmin ? 'Create your first project to start tracking milestones and tasks.' : 'Your agency will assign projects to you here. Check back soon.'}
          action={isAdmin ? <button onClick={openCreate} className="btn-primary"><Plus className="w-4 h-4" /> Create project</button> : undefined}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Search className="w-6 h-6" />}
          title="No projects match your filters"
          description="Try a different search term or clear the filters."
          action={<button onClick={clearFilters} className="btn-secondary"><X className="w-4 h-4" /> Clear filters</button>}
        />
      ) : (
        <>
          <p className="text-xs text-slate-500 dark:text-slate-400" aria-live="polite">
            Showing {filtered.length} of {projects.length} project{projects.length === 1 ? '' : 's'}
            {filtersActive && <button onClick={clearFilters} className="ml-2 text-indigo-600 dark:text-indigo-400 font-medium hover:underline">Clear filters</button>}
          </p>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((p) => (
              <div key={p.id} className="group relative card p-5 hover:border-indigo-400 dark:hover:border-indigo-700 hover:shadow-md transition flex flex-col">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <StatusBadge status={p.status} />
                  <PriorityBadge priority={p.priority} />
                </div>
                <h3 className="text-base font-bold group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">
                  {/* stretched link makes the whole card clickable while keeping the edit button separate */}
                  <Link to={`/projects/${p.id}`} className="after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-indigo-500">{p.name}</Link>
                </h3>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">{p.clientName}</p>
                <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2 mb-4 flex-1">{p.description}</p>

                <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span>Progress</span>
                    <span>{p.progress}%</span>
                  </div>
                  <ProgressBar value={p.progress} size="md" tone={p.progress >= 100 ? 'success' : 'brand'} label={`${p.name} progress`} />
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1">
                    <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {formatDate(p.deadline)}</span>
                    <DeadlineChip date={p.deadline} done={p.status === 'Completed'} />
                  </div>
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">{formatCurrency(p.budget, true)} budget</div>
                </div>

                {isAdmin && (
                  <button
                    onClick={() => openEdit(p)}
                    aria-label={`Edit ${p.name}`}
                    className="absolute z-10 top-12 right-4 p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {isAdmin && (
        <ProjectFormModal open={formOpen} onClose={() => setFormOpen(false)} onSaved={() => reload(true)} clients={clients} project={editing} />
      )}
    </div>
  );
};
