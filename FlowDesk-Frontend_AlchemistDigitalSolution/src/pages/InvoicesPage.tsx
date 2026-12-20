import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Plus, Eye, Trash2, FileText, Pencil, Search, X, CheckCircle2, Send } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import { useAsync } from '../hooks/useAsync';
import { usePageTitle } from '../hooks/usePageTitle';
import { Client, Invoice, InvoiceStatus, Project } from '../types';
import { StatusBadge } from '../components/Badges';
import { SkeletonCard, SkeletonRows } from '../components/ui/Skeleton';
import { EmptyState, ErrorState } from '../components/ui/States';
import { ConfirmDialog } from '../components/ui/Modal';
import { InvoiceFormModal } from '../components/InvoiceFormModal';
import { inputCls } from '../components/ui/Form';
import { calcInvoiceTotals, cx, effectiveInvoiceStatus, formatCurrency, formatDate } from '../lib/utils';

type Filter = 'All' | InvoiceStatus;

export const InvoicesPage: React.FC = () => {
  usePageTitle('Invoices');
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [statusFilter, setStatusFilter] = useState<Filter>('All');
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Invoice | null>(null);
  const [confirm, setConfirm] = useState<Invoice | null>(null);
  const [busy, setBusy] = useState(false);

  const { data, setData, loading, error, reload } = useAsync<{ invoices: Invoice[]; clients: Client[]; projects: Project[] }>(async () => {
    const [invoices, clients, projects] = await Promise.all([
      api.getInvoices(),
      isAdmin ? api.getClients() : Promise.resolve([] as Client[]),
      isAdmin ? api.getProjects() : Promise.resolve([] as Project[]),
    ]);
    return { invoices, clients, projects };
  }, [user?.id]);

  const invoices = data?.invoices ?? [];

  // "Edit" from the invoice preview page lands here with { editId } in router state
  useEffect(() => {
    const editId = (location.state as { editId?: string } | null)?.editId;
    if (!editId || !data) return;
    const inv = data.invoices.find((i) => i.id === editId);
    if (inv && isAdmin) {
      setEditing(inv);
      setFormOpen(true);
    }
    navigate(location.pathname, { replace: true, state: null });
  }, [data, location.state, location.pathname, navigate, isAdmin]);

  const rows = useMemo(
    () =>
      invoices
        .map((inv) => ({ inv, status: effectiveInvoiceStatus(inv), total: calcInvoiceTotals(inv).total }))
        .sort((a, b) => b.inv.issueDate.localeCompare(a.inv.issueDate) || b.inv.invoiceNumber.localeCompare(a.inv.invoiceNumber)),
    [invoices]
  );

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { All: rows.length, Draft: 0, Sent: 0, Paid: 0, Overdue: 0 };
    rows.forEach((r) => c[r.status]++);
    return c;
  }, [rows]);

  const summary = useMemo(() => {
    const sum = (f: (s: InvoiceStatus) => boolean) => rows.filter((r) => f(r.status)).reduce((a, r) => a + r.total, 0);
    return {
      invoiced: sum((s) => s !== 'Draft'),
      paid: sum((s) => s === 'Paid'),
      outstanding: sum((s) => s === 'Sent' || s === 'Overdue'),
      overdue: sum((s) => s === 'Overdue'),
    };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(
      ({ inv, status }) =>
        (statusFilter === 'All' || status === statusFilter) &&
        (!q || [inv.invoiceNumber, inv.clientName, inv.clientCompany, inv.projectName ?? ''].some((v) => v.toLowerCase().includes(q)))
    );
  }, [rows, statusFilter, search]);

  const openCreate = () => { setEditing(null); setFormOpen(true); };
  const openEdit = (inv: Invoice) => { setEditing(inv); setFormOpen(true); };

  const setStatus = async (inv: Invoice, status: InvoiceStatus) => {
    try {
      const updated = await api.updateInvoiceStatus(inv.id, status);
      setData((d) => (d ? { ...d, invoices: d.invoices.map((i) => (i.id === inv.id ? updated : i)) } : d));
      showToast(`${inv.invoiceNumber} marked as ${status}`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update invoice', 'error');
    }
  };

  const handleDelete = async () => {
    if (!confirm) return;
    setBusy(true);
    try {
      await api.deleteInvoice(confirm.id);
      setData((d) => (d ? { ...d, invoices: d.invoices.filter((i) => i.id !== confirm.id) } : d));
      showToast('Invoice deleted', 'success');
      setConfirm(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete invoice', 'error');
    } finally {
      setBusy(false);
    }
  };

  const tabs: Filter[] = isAdmin ? ['All', 'Draft', 'Sent', 'Paid', 'Overdue'] : ['All', 'Sent', 'Paid', 'Overdue'];

  const renderActions = (inv: Invoice, status: InvoiceStatus) => (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {isAdmin && status === 'Draft' && (
        <button onClick={() => setStatus(inv, 'Sent')} className="btn-ghost-sm" title="Mark as sent"><Send className="w-3.5 h-3.5" /> Send</button>
      )}
      {isAdmin && (status === 'Sent' || status === 'Overdue') && (
        <button onClick={() => setStatus(inv, 'Paid')} className="btn-ghost-sm !text-emerald-700 dark:!text-emerald-400" title="Mark as paid"><CheckCircle2 className="w-3.5 h-3.5" /> Paid</button>
      )}
      {isAdmin && (
        <button onClick={() => openEdit(inv)} className="btn-ghost-sm" aria-label={`Edit ${inv.invoiceNumber}`}><Pencil className="w-3.5 h-3.5" /> Edit</button>
      )}
      <Link to={`/invoices/${inv.id}`} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 text-xs font-semibold hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition">
        <Eye className="w-3.5 h-3.5" /> Preview
      </Link>
      {isAdmin && (
        <button onClick={() => setConfirm(inv)} className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40" aria-label={`Delete ${inv.invoiceNumber}`}><Trash2 className="w-4 h-4" /></button>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{isAdmin ? 'Invoices' : 'My Invoices'}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isAdmin ? 'Create, manage, and export print-ready invoices.' : 'Review and print the invoices issued to your company.'}
          </p>
        </div>
        {isAdmin && (
          <button onClick={openCreate} className="btn-primary self-start sm:self-auto"><Plus className="w-4 h-4" /> Create Invoice</button>
        )}
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => reload()} />
      ) : (
        <>
          {/* Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
            ) : (
              [
                { label: 'Total invoiced', value: summary.invoiced, tone: '' },
                { label: 'Paid', value: summary.paid, tone: 'text-emerald-600 dark:text-emerald-400' },
                { label: 'Outstanding', value: summary.outstanding, tone: 'text-sky-600 dark:text-sky-400' },
                { label: 'Overdue', value: summary.overdue, tone: summary.overdue ? 'text-rose-600 dark:text-rose-400' : '' },
              ].map((c) => (
                <div key={c.label} className="card p-4">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{c.label}</p>
                  <p className={`text-xl font-bold mt-1 tabular-nums ${c.tone}`}>{formatCurrency(c.value, true)}</p>
                </div>
              ))
            )}
          </div>

          {/* Filters */}
          <div className="flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
            <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1" role="tablist" aria-label="Filter invoices by status">
              {tabs.map((t) => (
                <button
                  key={t}
                  role="tab"
                  aria-selected={statusFilter === t}
                  onClick={() => setStatusFilter(t)}
                  className={cx(
                    'shrink-0 px-3.5 py-2 rounded-xl text-sm font-medium border transition',
                    statusFilter === t
                      ? 'bg-indigo-600 border-indigo-600 text-white'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  )}
                >
                  {t} <span className={cx('ml-1 text-xs', statusFilter === t ? 'text-indigo-100' : 'text-slate-400')}>{counts[t]}</span>
                </button>
              ))}
            </div>
            <div className="relative lg:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search invoice, client, project…" aria-label="Search invoices" className={`${inputCls()} pl-10 !bg-white dark:!bg-slate-900`} />
            </div>
          </div>

          {/* List */}
          {loading ? (
            <div className="card overflow-hidden"><SkeletonRows rows={5} /></div>
          ) : invoices.length === 0 ? (
            <EmptyState
              icon={<FileText className="w-6 h-6" />}
              title={isAdmin ? 'No invoices yet' : 'No invoices yet'}
              description={isAdmin ? 'Create your first invoice — totals and tax are calculated automatically.' : 'Invoices sent to you by your agency will show up here.'}
              action={isAdmin ? <button onClick={openCreate} className="btn-primary"><Plus className="w-4 h-4" /> Create invoice</button> : undefined}
            />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={<Search className="w-6 h-6" />}
              title="No invoices match your filters"
              action={<button onClick={() => { setSearch(''); setStatusFilter('All'); }} className="btn-secondary"><X className="w-4 h-4" /> Clear filters</button>}
            />
          ) : (
            <>
              {/* Desktop / tablet table */}
              <div className="hidden md:block card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th scope="col" className="px-5 py-3.5">Invoice #</th>
                        <th scope="col" className="px-5 py-3.5">Client</th>
                        <th scope="col" className="px-5 py-3.5">Issue Date</th>
                        <th scope="col" className="px-5 py-3.5">Due Date</th>
                        <th scope="col" className="px-5 py-3.5 text-right">Total</th>
                        <th scope="col" className="px-5 py-3.5">Status</th>
                        <th scope="col" className="px-5 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filtered.map(({ inv, status, total }) => (
                        <tr key={inv.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition">
                          <td className="px-5 py-4 font-semibold whitespace-nowrap">{inv.invoiceNumber}</td>
                          <td className="px-5 py-4">
                            <div className="font-medium">{inv.clientCompany}</div>
                            <div className="text-xs text-slate-500">{inv.clientName}</div>
                          </td>
                          <td className="px-5 py-4 text-slate-500 whitespace-nowrap">{formatDate(inv.issueDate)}</td>
                          <td className={cx('px-5 py-4 whitespace-nowrap', status === 'Overdue' ? 'text-rose-600 dark:text-rose-400 font-medium' : 'text-slate-500')}>{formatDate(inv.dueDate)}</td>
                          <td className="px-5 py-4 font-bold text-right tabular-nums">{formatCurrency(total)}</td>
                          <td className="px-5 py-4"><StatusBadge status={status} /></td>
                          <td className="px-5 py-4">{renderActions(inv, status)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile cards */}
              <div className="md:hidden space-y-3">
                {filtered.map(({ inv, status, total }) => (
                  <div key={inv.id} className="card p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-bold">{inv.invoiceNumber}</p>
                        <p className="text-sm text-slate-600 dark:text-slate-300">{inv.clientCompany}</p>
                      </div>
                      <StatusBadge status={status} />
                    </div>
                    <div className="flex items-end justify-between mt-3">
                      <div className="text-xs text-slate-500 dark:text-slate-400 space-y-0.5">
                        <p>Issued {formatDate(inv.issueDate)}</p>
                        <p className={status === 'Overdue' ? 'text-rose-600 dark:text-rose-400 font-medium' : ''}>Due {formatDate(inv.dueDate)}</p>
                      </div>
                      <p className="text-lg font-extrabold tabular-nums">{formatCurrency(total)}</p>
                    </div>
                    <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">{renderActions(inv, status)}</div>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {isAdmin && (
        <>
          <InvoiceFormModal
            open={formOpen}
            onClose={() => setFormOpen(false)}
            onSaved={() => reload(true)}
            clients={data?.clients ?? []}
            projects={data?.projects ?? []}
            existing={invoices}
            invoice={editing}
          />
          <ConfirmDialog open={!!confirm} title="Delete invoice?" message={`${confirm?.invoiceNumber} will be permanently removed. This cannot be undone.`} busy={busy} onConfirm={handleDelete} onCancel={() => setConfirm(null)} />
        </>
      )}
    </div>
  );
};
