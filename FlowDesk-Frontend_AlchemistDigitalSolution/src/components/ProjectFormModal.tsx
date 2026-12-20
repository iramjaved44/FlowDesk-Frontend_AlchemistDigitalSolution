import React, { useEffect, useState } from 'react';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { Client, Priority, Project, ProjectStatus } from '../types';
import { addDaysISO, todayISO, uid } from '../lib/utils';
import { Modal } from './ui/Modal';
import { Field, inputCls } from './ui/Form';

interface MilestoneRow {
  id: string;
  title: string;
  dueDate: string;
  progress: string;
}

type Errors = Record<string, string | undefined>;

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: (p: Project) => void;
  clients: Client[];
  project?: Project | null; // present = edit mode
}

const STATUSES: ProjectStatus[] = ['Active', 'In Review', 'On Hold', 'Completed'];
const PRIORITIES: Priority[] = ['Low', 'Medium', 'High', 'Urgent'];

export const ProjectFormModal: React.FC<Props> = ({ open, onClose, onSaved, clients, project }) => {
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [clientId, setClientId] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('Active');
  const [priority, setPriority] = useState<Priority>('Medium');
  const [budget, setBudget] = useState('');
  const [startDate, setStartDate] = useState('');
  const [deadline, setDeadline] = useState('');
  const [milestones, setMilestones] = useState<MilestoneRow[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  // (re)initialise the form every time the dialog opens
  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (project) {
      setName(project.name);
      setDescription(project.description);
      setClientId(project.clientId);
      setStatus(project.status);
      setPriority(project.priority);
      setBudget(String(project.budget));
      setStartDate(project.startDate);
      setDeadline(project.deadline);
      setMilestones(project.milestones.map((m) => ({ id: m.id, title: m.title, dueDate: m.dueDate, progress: String(m.progress) })));
    } else {
      const today = todayISO();
      setName('');
      setDescription('');
      setClientId(clients[0]?.id ?? '');
      setStatus('Active');
      setPriority('Medium');
      setBudget('');
      setStartDate(today);
      setDeadline(addDaysISO(today, 60));
      setMilestones([{ id: uid('m'), title: 'Kickoff & Requirements', dueDate: addDaysISO(today, 14), progress: '0' }]);
    }
  }, [open, project, clients]);

  const updateMs = (id: string, patch: Partial<MilestoneRow>) =>
    setMilestones((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  const validate = (): Errors => {
    const e: Errors = {};
    if (name.trim().length < 3) e.name = 'Project name must be at least 3 characters.';
    if (!clientId) e.clientId = 'Please choose a client.';
    if (budget === '' || Number(budget) < 0 || Number.isNaN(Number(budget))) e.budget = 'Enter a budget of 0 or more.';
    if (!startDate) e.startDate = 'Start date is required.';
    if (!deadline) e.deadline = 'Deadline is required.';
    else if (startDate && deadline < startDate) e.deadline = 'Deadline cannot be before the start date.';
    milestones.forEach((m) => {
      if (!m.title.trim()) e[`ms-${m.id}-title`] = 'Milestone title is required.';
      const p = Number(m.progress);
      if (m.progress === '' || Number.isNaN(p) || p < 0 || p > 100) e[`ms-${m.id}-progress`] = '0–100';
    });
    return e;
  };

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const v = validate();
    setErrors(v);
    if (Object.values(v).some(Boolean)) return;
    const client = clients.find((c) => c.id === clientId);
    const payload = {
      name: name.trim(),
      description: description.trim(),
      clientId,
      clientName: client?.company ?? project?.clientName ?? 'Client',
      status,
      priority,
      budget: Number(budget),
      startDate,
      deadline,
      milestones: milestones.map((m) => ({
        id: m.id,
        title: m.title.trim(),
        dueDate: m.dueDate || deadline,
        progress: Number(m.progress),
        completed: Number(m.progress) >= 100,
      })),
    };
    setSaving(true);
    try {
      const saved = project ? await api.updateProject(project.id, payload) : await api.createProject(payload);
      showToast(project ? 'Project updated' : 'Project created successfully', 'success');
      onSaved(saved);
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save project', 'error');
    } finally {
      setSaving(false);
    }
  };

  const formId = 'project-form';

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={project ? 'Edit Project' : 'Create New Project'}
      subtitle="Project progress is calculated from the average of its milestones."
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" form={formId} disabled={saving} className="btn-primary">
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {project ? 'Save Changes' : 'Create Project'}
          </button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Field label="Project name" required error={errors.name}>
          {(a) => <input {...a} value={name} onChange={(e) => setName(e.target.value)} className={inputCls(!!errors.name)} placeholder="e.g. Acme Mobile App" />}
        </Field>
        <Field label="Description">
          {(a) => <textarea {...a} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls()} placeholder="What is this project about?" />}
        </Field>

        <div className="grid sm:grid-cols-3 gap-3">
          <Field label="Client" required error={errors.clientId}>
            {(a) => (
              <select {...a} value={clientId} onChange={(e) => setClientId(e.target.value)} className={inputCls(!!errors.clientId)}>
                {clients.length === 0 && <option value="">No clients yet</option>}
                {clients.map((c) => <option key={c.id} value={c.id}>{c.company}</option>)}
              </select>
            )}
          </Field>
          <Field label="Status">
            {(a) => (
              <select {...a} value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus)} className={inputCls()}>
                {STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            )}
          </Field>
          <Field label="Priority">
            {(a) => (
              <select {...a} value={priority} onChange={(e) => setPriority(e.target.value as Priority)} className={inputCls()}>
                {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
              </select>
            )}
          </Field>
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <Field label="Budget (USD)" required error={errors.budget}>
            {(a) => <input {...a} type="number" min="0" step="100" inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} className={inputCls(!!errors.budget)} placeholder="10000" />}
          </Field>
          <Field label="Start date" required error={errors.startDate}>
            {(a) => <input {...a} type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputCls(!!errors.startDate)} />}
          </Field>
          <Field label="Deadline" required error={errors.deadline}>
            {(a) => <input {...a} type="date" value={deadline} min={startDate} onChange={(e) => setDeadline(e.target.value)} className={inputCls(!!errors.deadline)} />}
          </Field>
        </div>

        {/* Milestones */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Milestones</span>
            <button
              type="button"
              onClick={() => setMilestones((p) => [...p, { id: uid('m'), title: '', dueDate: deadline, progress: '0' }])}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              <Plus className="w-3.5 h-3.5" /> Add milestone
            </button>
          </div>
          <div className="space-y-2">
            {milestones.map((m, idx) => (
              <div key={m.id} className="grid grid-cols-12 gap-2 items-start p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <div className="col-span-12 sm:col-span-5">
                  <input aria-label={`Milestone ${idx + 1} title`} value={m.title} onChange={(e) => updateMs(m.id, { title: e.target.value })} placeholder="Milestone title"
                    className={inputCls(!!errors[`ms-${m.id}-title`])} />
                  {errors[`ms-${m.id}-title`] && <p className="mt-1 text-xs text-rose-600">{errors[`ms-${m.id}-title`]}</p>}
                </div>
                <div className="col-span-7 sm:col-span-4">
                  <input aria-label={`Milestone ${idx + 1} due date`} type="date" value={m.dueDate} onChange={(e) => updateMs(m.id, { dueDate: e.target.value })} className={inputCls()} />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <div className="relative">
                    <input aria-label={`Milestone ${idx + 1} progress percent`} type="number" min="0" max="100" value={m.progress} onChange={(e) => updateMs(m.id, { progress: e.target.value })}
                      className={`${inputCls(!!errors[`ms-${m.id}-progress`])} pr-7`} />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">%</span>
                  </div>
                </div>
                <button type="button" onClick={() => setMilestones((p) => p.filter((x) => x.id !== m.id))}
                  aria-label={`Remove milestone ${idx + 1}`} className="col-span-1 flex justify-center pt-2.5 text-rose-500 hover:text-rose-700">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            {milestones.length === 0 && <p className="text-xs text-slate-400">No milestones yet — add one to track progress.</p>}
          </div>
        </div>
      </form>
    </Modal>
  );
};
