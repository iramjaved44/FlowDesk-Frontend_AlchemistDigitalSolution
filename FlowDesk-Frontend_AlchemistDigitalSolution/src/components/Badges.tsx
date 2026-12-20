import React from 'react';
import { CalendarClock } from 'lucide-react';
import { InvoiceStatus, Priority, ProjectStatus } from '../types';
import { deadlineLabel } from '../lib/utils';

type AnyStatus = ProjectStatus | InvoiceStatus | 'Inactive';

const STATUS_STYLES: Record<string, string> = {
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  Completed: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800',
  'In Review': 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  Sent: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
  Draft: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  'On Hold': 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  Inactive: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  Overdue: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
};

/** `print` makes the badge keep its colours on the (always white) printed invoice */
export const StatusBadge: React.FC<{ status: AnyStatus }> = ({ status }) => (
  <span
    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${
      STATUS_STYLES[status] || STATUS_STYLES.Draft
    }`}
  >
    {status}
  </span>
);

export const PriorityBadge: React.FC<{ priority: Priority }> = ({ priority }) => {
  const styles: Record<Priority, string> = {
    Low: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    Medium: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
    High: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    Urgent: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold ${styles[priority]}`}>
      {priority}
    </span>
  );
};

/** "12d left" / "Due today" / "3d overdue" chip */
export const DeadlineChip: React.FC<{ date: string; done?: boolean }> = ({ date, done }) => {
  if (done) return null;
  const { text, tone } = deadlineLabel(date);
  const styles = {
    danger: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
    warn: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    ok: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  }[tone];
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap ${styles}`}>
      <CalendarClock className="w-3 h-3" />
      {text}
    </span>
  );
};

export { SkeletonCard } from './ui/Skeleton';
