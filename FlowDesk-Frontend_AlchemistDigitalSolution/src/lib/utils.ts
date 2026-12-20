import { Invoice, InvoiceStatus, Milestone, Project, Task } from '../types';

/* ------------------------------ Dates ------------------------------ */

const pad = (n: number) => String(n).padStart(2, '0');

/** Today's date as local YYYY-MM-DD */
export const todayISO = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const addDaysISO = (iso: string, days: number): string => {
  const d = parseISO(iso);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** Parse YYYY-MM-DD as a *local* date (avoids the UTC off-by-one bug) */
export const parseISO = (iso: string): Date => {
  const [y, m, d] = (iso || '').slice(0, 10).split('-').map(Number);
  return new Date(y || 1970, (m || 1) - 1, d || 1);
};

export const formatDate = (iso?: string): string => {
  if (!iso) return '—';
  const d = parseISO(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const formatDateTime = (value?: string): string => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
};

/** Whole days from today until `iso` (negative = in the past) */
export const daysUntil = (iso: string): number => {
  const a = parseISO(todayISO()).getTime();
  const b = parseISO(iso).getTime();
  return Math.round((b - a) / 86_400_000);
};

export const deadlineLabel = (iso: string): { text: string; tone: 'danger' | 'warn' | 'ok' } => {
  const d = daysUntil(iso);
  if (d < 0) return { text: `${Math.abs(d)}d overdue`, tone: 'danger' };
  if (d === 0) return { text: 'Due today', tone: 'warn' };
  if (d <= 7) return { text: `${d}d left`, tone: 'warn' };
  return { text: `${d}d left`, tone: 'ok' };
};

/* ------------------------------ Money ------------------------------ */

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const currencyWhole = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

export const formatCurrency = (n: number, whole = false): string =>
  (whole ? currencyWhole : currency).format(Number.isFinite(n) ? n : 0);

/* ----------------------------- Invoices ---------------------------- */

export const calcInvoiceTotals = (invoice: Pick<Invoice, 'items' | 'taxRate'>) => {
  const subtotal = invoice.items.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0),
    0
  );
  const tax = subtotal * ((Number(invoice.taxRate) || 0) / 100);
  return { subtotal, tax, total: subtotal + tax };
};

/** A "Sent" invoice whose due date has passed is shown as Overdue automatically */
export const effectiveInvoiceStatus = (inv: Pick<Invoice, 'status' | 'dueDate'>): InvoiceStatus =>
  inv.status === 'Sent' && daysUntil(inv.dueDate) < 0 ? 'Overdue' : inv.status;

export const nextInvoiceNumber = (invoices: Pick<Invoice, 'invoiceNumber'>[], year = new Date().getFullYear()): string => {
  const max = invoices.reduce((acc, i) => {
    const m = /(\d+)$/.exec(i.invoiceNumber);
    return m ? Math.max(acc, Number(m[1])) : acc;
  }, 0);
  return `INV-${year}-${String(max + 1).padStart(3, '0')}`;
};

/* ----------------------------- Projects ---------------------------- */

export const progressFromMilestones = (milestones: Milestone[], fallback = 0): number =>
  milestones.length
    ? Math.round(milestones.reduce((s, m) => s + (Number(m.progress) || 0), 0) / milestones.length)
    : fallback;

export const isTaskOverdue = (t: Pick<Task, 'status' | 'dueDate'>): boolean =>
  t.status !== 'Done' && !!t.dueDate && daysUntil(t.dueDate) < 0;

export const computeDashboardStats = (projects: Project[], tasks: Task[], invoices: Invoice[]) => {
  const eff = invoices.filter((i) => i.status !== 'Draft');
  const withStatus = eff.map((i) => ({ ...i, status: effectiveInvoiceStatus(i) }));
  const sum = (list: Invoice[]) => list.reduce((a, i) => a + calcInvoiceTotals(i).total, 0);
  const overdue = withStatus.filter((i) => i.status === 'Overdue');
  return {
    activeProjects: projects.filter((p) => p.status !== 'Completed').length,
    pendingTasks: tasks.filter((t) => t.status !== 'Done').length,
    overdueInvoices: overdue.length,
    overdueAmount: sum(overdue),
    totalRevenue: sum(withStatus.filter((i) => i.status === 'Paid')),
    outstandingBalance: sum(withStatus.filter((i) => i.status === 'Sent' || i.status === 'Overdue')),
  };
};

/* ------------------------------ Misc ------------------------------- */

export const initialsOf = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'FD';

export const isValidEmail = (v: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

export const passwordChecks = (pw: string) => ({
  length: pw.length >= 8,
  upper: /[A-Z]/.test(pw),
  lower: /[a-z]/.test(pw),
  number: /\d/.test(pw),
});

export const passwordScore = (pw: string): number => Object.values(passwordChecks(pw)).filter(Boolean).length;

export const uid = (prefix = 'id'): string => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export const cx = (...parts: Array<string | false | null | undefined>): string => parts.filter(Boolean).join(' ');
