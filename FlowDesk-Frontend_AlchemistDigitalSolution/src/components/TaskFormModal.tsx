import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { Priority, Task, TaskStatus, TeamMember } from '../types';
import { addDaysISO, todayISO } from '../lib/utils';
import { Modal } from './ui/Modal';
import { Field, inputCls } from './ui/Form';

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: (t: Task, isNew: boolean) => void;
  projectId: string;
  team: TeamMember[];
  task?: Task | null; // present = edit mode
}

const STATUSES: TaskStatus[] = ['To Do', 'In Progress', 'Review', 'Done'];
const PRIORITIES: Priority[] = ['Low', 'Medium', 'High', 'Urgent'];

export const TaskFormModal: React.FC<Props> = ({ open, onClose, onSaved, projectId, team, task }) => {
  const { showToast } = useToast();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>('To Do');
  const [priority, setPriority] = useState<Priority>('Medium');
  const [assignee, setAssignee] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setTitle(task?.title ?? '');
    setDescription(task?.description ?? '');
    setStatus(task?.status ?? 'To Do');
    setPriority(task?.priority ?? 'Medium');
    setAssignee(task?.assignee ?? team[0]?.name ?? '');
    setDueDate(task?.dueDate ?? addDaysISO(todayISO(), 7));
  }, [open, task, team]);

  // keep an existing assignee selectable even if they are not in the team roster
  const assignees = team.map((m) => m.name);
  if (assignee && !assignees.includes(assignee)) assignees.push(assignee);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v: Record<string, string | undefined> = {};
    if (title.trim().length < 3) v.title = 'Task title must be at least 3 characters.';
    if (!assignee) v.assignee = 'Assign this task to someone.';
    if (!dueDate) v.dueDate = 'Pick a due date.';
    setErrors(v);
    if (Object.values(v).some(Boolean)) return;
    const payload = { projectId, title: title.trim(), description: description.trim(), status, priority, assignee, dueDate };
    setSaving(true);
    try {
      const saved = task ? await api.updateTask(task.id, payload) : await api.createTask(payload);
      showToast(task ? 'Task updated' : `Task added to ${status}`, 'success');
      onSaved(saved, !task);
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save task', 'error');
    } finally {
      setSaving(false);
    }
  };

  const formId = 'task-form';
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={task ? 'Edit Task' : 'Add Kanban Task'}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" form={formId} disabled={saving} className="btn-primary">
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {task ? 'Save Task' : 'Add Task'}
          </button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Field label="Title" required error={errors.title}>
          {(a) => <input {...a} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Build login screen" className={inputCls(!!errors.title)} />}
        </Field>
        <Field label="Description">
          {(a) => <textarea {...a} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Add context, acceptance criteria…" className={inputCls()} />}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Status">
            {(a) => <select {...a} value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)} className={inputCls()}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>}
          </Field>
          <Field label="Priority">
            {(a) => <select {...a} value={priority} onChange={(e) => setPriority(e.target.value as Priority)} className={inputCls()}>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</select>}
          </Field>
          <Field label="Assignee" required error={errors.assignee}>
            {(a) => (
              <select {...a} value={assignee} onChange={(e) => setAssignee(e.target.value)} className={inputCls(!!errors.assignee)}>
                {assignees.map((n) => <option key={n}>{n}</option>)}
              </select>
            )}
          </Field>
          <Field label="Due date" required error={errors.dueDate}>
            {(a) => <input {...a} type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputCls(!!errors.dueDate)} />}
          </Field>
        </div>
      </form>
    </Modal>
  );
};
