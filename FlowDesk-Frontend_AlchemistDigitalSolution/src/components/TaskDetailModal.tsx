import React, { useEffect, useRef, useState } from 'react';
import { Loader2, MessageSquare, Pencil, Send, Trash2, User as UserIcon, CalendarDays } from 'lucide-react';
import { Task, TaskStatus } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import { formatDate, formatDateTime, isTaskOverdue } from '../lib/utils';
import { PriorityBadge } from './Badges';
import { Modal } from './ui/Modal';
import { inputCls } from './ui/Form';

export const TASK_COLUMNS: TaskStatus[] = ['To Do', 'In Progress', 'Review', 'Done'];

interface Props {
  task: Task | null;
  onClose: () => void;
  onStatusChange: (taskId: string, status: TaskStatus) => void;
  onTaskUpdated: (t: Task) => void;
  onEdit: (t: Task) => void;
  onDelete: (t: Task) => void;
}

/** Task Detail modal: description, priority badge, due date, assignee and comments */
export const TaskDetailModal: React.FC<Props> = ({ task, onClose, onStatusChange, onTaskUpdated, onEdit, onDelete }) => {
  const { isAdmin } = useAuth();
  const { showToast } = useToast();
  const [text, setText] = useState('');
  const [posting, setPosting] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const count = task?.comments.length ?? 0;

  useEffect(() => {
    setText('');
  }, [task?.id]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [count]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task || !text.trim() || posting) return;
    setPosting(true);
    try {
      const updated = await api.addTaskComment(task.id, text.trim());
      onTaskUpdated(updated);
      setText('');
      showToast('Comment posted', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to post comment', 'error');
    } finally {
      setPosting(false);
    }
  };

  const overdue = task ? isTaskOverdue(task) : false;

  return (
    <Modal
      open={!!task}
      onClose={onClose}
      size="lg"
      title={task?.title ?? ''}
      footer={
        isAdmin && task ? (
          <>
            <button type="button" onClick={() => onDelete(task)} className="btn-secondary !text-rose-600 dark:!text-rose-400 mr-auto">
              <Trash2 className="w-4 h-4" /> Delete
            </button>
            <button type="button" onClick={() => onEdit(task)} className="btn-secondary">
              <Pencil className="w-4 h-4" /> Edit task
            </button>
          </>
        ) : undefined
      }
    >
      {task && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <PriorityBadge priority={task.priority} />
            <span className={`inline-flex items-center gap-1 text-xs font-medium ${overdue ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500'}`}>
              <CalendarDays className="w-3.5 h-3.5" /> Due {formatDate(task.dueDate)}{overdue && ' · overdue'}
            </span>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line">{task.description || 'No description provided.'}</p>

          <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs">
            <div>
              <span className="text-slate-500 block mb-1">Assignee</span>
              <span className="font-semibold inline-flex items-center gap-1.5 text-sm"><UserIcon className="w-3.5 h-3.5 text-slate-400" /> {task.assignee}</span>
            </div>
            <div>
              <span className="text-slate-500 block mb-1">Status</span>
              {isAdmin ? (
                <select
                  value={task.status}
                  aria-label="Task status"
                  onChange={(e) => onStatusChange(task.id, e.target.value as TaskStatus)}
                  className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold text-sm"
                >
                  {TASK_COLUMNS.map((c) => <option key={c}>{c}</option>)}
                </select>
              ) : (
                <span className="font-semibold text-sm">{task.status}</span>
              )}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold mb-3 inline-flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-slate-400" /> Comments ({count})
            </h3>
            <div ref={listRef} className="space-y-3 mb-4 max-h-52 overflow-y-auto pr-1">
              {count === 0 ? (
                <p className="text-xs text-slate-400">No comments yet. Start the discussion below.</p>
              ) : (
                task.comments.map((c) => (
                  <div key={c.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-sm">
                    <div className="flex items-center justify-between gap-2 text-xs mb-1">
                      <span className="font-semibold">
                        {c.authorName}{' '}
                        <span className={`ml-1 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${c.authorRole === 'admin' ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300' : 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300'}`}>
                          {c.authorRole}
                        </span>
                      </span>
                      <time className="text-slate-400 shrink-0">{formatDateTime(c.createdAt)}</time>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 whitespace-pre-line">{c.content}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={submit} className="flex gap-2">
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Write a comment…"
                aria-label="Write a comment"
                maxLength={1000}
                className={inputCls()}
              />
              <button type="submit" disabled={!text.trim() || posting} aria-label="Post comment" className="btn-primary !px-3.5">
                {posting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </button>
            </form>
          </div>
        </div>
      )}
    </Modal>
  );
};
