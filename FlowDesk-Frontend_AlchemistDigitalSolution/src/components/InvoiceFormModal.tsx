import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { Client, Invoice, InvoiceStatus, Project } from '../types';
import { addDaysISO, calcInvoiceTotals, formatCurrency, nextInvoiceNumber, todayISO, uid } from '../lib/utils';
import { Modal } from './ui/Modal';
import { Field, inputCls } from './ui/Form';

interface Row {
  id: string;
  description: string;
  quantity: string;
  unitPrice: string;
}

type Errors = Record<string, string | undefined>;

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: (inv: Invoice) => void;
  clients: Client[];
  projects: Project[];
  existing: Invoice[]; // used for unique numbering
  invoice?: Invoice | null; // present = edit mode
}

const STATUSES: InvoiceStatus[] = ['Draft', 'Sent', 'Paid', 'Overdue'];
const newRow = (): Row => ({ id: uid('li'), description: '', quantity: '1', unitPrice: '' });

export const InvoiceFormModal: React.FC<Props> = ({ open, onClose, onSaved, clients, projects, existing, invoice }) => {
  const { showToast } = useToast();
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [clientId, setClientId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [issueDate, setIssueDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [status, setStatus] = useState<InvoiceStatus>('Draft');
  const [taxRate, setTaxRate] = useState('10');
  const [notes, setNotes] = useState('');
  const [rows, setRows] = useState<Row[]>([newRow()]);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (invoice) {
      setInvoiceNumber(invoice.invoiceNumber);
      setClientId(invoice.clientId);
      setProjectId(invoice.projectId ?? '');
      setIssueDate(invoice.issueDate);
      setDueDate(invoice.dueDate);
      setStatus(invoice.status);
      setTaxRate(String(invoice.taxRate));
      setNotes(invoice.notes ?? '');
      setRows(invoice.items.map((i) => ({ id: i.id, description: i.description, quantity: String(i.quantity), unitPrice: String(i.unitPrice) })));
    } else {
      const today = todayISO();
      setInvoiceNumber(nextInvoiceNumber(existing));
      setClientId(clients[0]?.id ?? '');
      setProjectId('');
      setIssueDate(today);
      setDueDate(addDaysISO(today, 30));
      setStatus('Draft');
      setTaxRate('10');
      setNotes('Thank you for your business!');
      setRows([newRow()]);
    }
  }, [open, invoice, clients, existing]);

  const clientProjects = useMemo(() => projects.filter((p) => p.clientId === clientId), [projects, clientId]);

  const totals = useMemo(
    () =>
      calcInvoiceTotals({
        taxRate: Number(taxRate) || 0,
        items: rows.map((r) => ({ id: r.id, description: r.description, quantity: Number(r.quantity) || 0, unitPrice: Number(r.unitPrice) || 0 })),
      }),
    [rows, taxRate]
  );

  const updateRow = (id: string, patch: Partial<Row>) => setRows((p) => p.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const validate = (): Errors => {
    const e: Errors = {};
    if (!invoiceNumber.trim()) e.invoiceNumber = 'Invoice number is required.';
    else if (existing.some((i) => i.id !== invoice?.id && i.invoiceNumber.toLowerCase() === invoiceNumber.trim().toLowerCase()))
      e.invoiceNumber = 'This invoice number is already in use.';
    if (!clientId) e.clientId = 'Choose a client.';
    if (!issueDate) e.issueDate = 'Issue date is required.';
    if (!dueDate) e.dueDate = 'Due date is required.';
    else if (issueDate && dueDate < issueDate) e.dueDate = 'Due date cannot be before the issue date.';
    const tax = Number(taxRate);
    if (taxRate === '' || Number.isNaN(tax) || tax < 0 || tax > 100) e.taxRate = 'Tax must be 0–100%.';
    if (rows.length === 0) e.items = 'Add at least one line item.';
    rows.forEach((r) => {
      if (!r.description.trim()) e[`d-${r.id}`] = 'Description required';
      if (!(Number(r.quantity) > 0)) e[`q-${r.id}`] = 'Qty > 0';
      if (r.unitPrice === '' || Number(r.unitPrice) < 0 || Number.isNaN(Number(r.unitPrice))) e[`p-${r.id}`] = 'Price ≥ 0';
    });
    return e;
  };

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const v = validate();
    setErrors(v);
    if (Object.values(v).some(Boolean)) return;
    const client = clients.find((c) => c.id === clientId);
    const project = projects.find((p) => p.id === projectId);
    const payload = {
      invoiceNumber: invoiceNumber.trim(),
      clientId,
      clientName: client?.name ?? invoice?.clientName ?? '',
      clientEmail: client?.email ?? invoice?.clientEmail ?? '',
      clientCompany: client?.company ?? invoice?.clientCompany ?? '',
      projectId: project?.id,
      projectName: project?.name,
      issueDate,
      dueDate,
      status,
      taxRate: Number(taxRate),
      notes: notes.trim(),
      items: rows.map((r) => ({ id: r.id, description: r.description.trim(), quantity: Number(r.quantity), unitPrice: Number(r.unitPrice) })),
    };
    setSaving(true);
    try {
      const saved = invoice ? await api.updateInvoice(invoice.id, payload) : await api.createInvoice(payload);
      showToast(invoice ? 'Invoice updated' : 'Invoice created', 'success');
      onSaved(saved);
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save invoice', 'error');
    } finally {
      setSaving(false);
    }
  };

  const formId = 'invoice-form';
  const small = 'sm:hidden block text-[11px] font-medium text-slate-500 mb-1';

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={invoice ? `Edit Invoice ${invoice.invoiceNumber}` : 'Create New Invoice'}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" form={formId} disabled={saving} className="btn-primary">
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {invoice ? 'Save Invoice' : 'Create Invoice'}
          </button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid sm:grid-cols-3 gap-3">
          <Field label="Invoice #" required error={errors.invoiceNumber}>
            {(a) => <input {...a} value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} className={inputCls(!!errors.invoiceNumber)} />}
          </Field>
          <Field label="Client" required error={errors.clientId}>
            {(a) => (
              <select {...a} value={clientId} onChange={(e) => { setClientId(e.target.value); setProjectId(''); }} className={inputCls(!!errors.clientId)}>
                {clients.length === 0 && <option value="">No clients yet</option>}
                {clients.map((c) => <option key={c.id} value={c.id}>{c.company}</option>)}
              </select>
            )}
          </Field>
          <Field label="Project" hint="Optional">
            {(a) => (
              <select {...a} value={projectId} onChange={(e) => setProjectId(e.target.value)} className={inputCls()}>
                <option value="">— None —</option>
                {clientProjects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            )}
          </Field>
        </div>

        <div className="grid sm:grid-cols-4 gap-3">
          <Field label="Issue date" required error={errors.issueDate}>
            {(a) => <input {...a} type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className={inputCls(!!errors.issueDate)} />}
          </Field>
          <Field label="Due date" required error={errors.dueDate}>
            {(a) => <input {...a} type="date" value={dueDate} min={issueDate} onChange={(e) => setDueDate(e.target.value)} className={inputCls(!!errors.dueDate)} />}
          </Field>
          <Field label="Tax rate (%)" required error={errors.taxRate}>
            {(a) => <input {...a} type="number" min="0" max="100" step="0.1" inputMode="decimal" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className={inputCls(!!errors.taxRate)} />}
          </Field>
          <Field label="Status">
            {(a) => <select {...a} value={status} onChange={(e) => setStatus(e.target.value as InvoiceStatus)} className={inputCls()}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>}
          </Field>
        </div>

        {/* Dynamic line items */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Line items</span>
            <button type="button" onClick={() => setRows((p) => [...p, newRow()])} className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
              <Plus className="w-3.5 h-3.5" /> Add item
            </button>
          </div>
          {errors.items && <p role="alert" className="text-xs text-rose-600 mb-2">{errors.items}</p>}

          <div className="hidden sm:grid grid-cols-12 gap-2 px-1 mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            <span className="col-span-5">Description</span><span className="col-span-2">Qty</span><span className="col-span-2">Unit price</span><span className="col-span-2 text-right">Amount</span><span />
          </div>
          <div className="space-y-2.5">
            {rows.map((r, idx) => {
              const amount = (Number(r.quantity) || 0) * (Number(r.unitPrice) || 0);
              return (
                <div key={r.id} className="grid grid-cols-12 gap-2 items-start p-2.5 sm:p-0 rounded-xl bg-slate-50 dark:bg-slate-800/40 sm:bg-transparent sm:dark:bg-transparent">
                  <div className="col-span-12 sm:col-span-5">
                    <label className={small}>Description</label>
                    <input aria-label={`Item ${idx + 1} description`} placeholder="Description" value={r.description} onChange={(e) => updateRow(r.id, { description: e.target.value })} className={inputCls(!!errors[`d-${r.id}`])} />
                    {errors[`d-${r.id}`] && <p className="mt-1 text-xs text-rose-600">{errors[`d-${r.id}`]}</p>}
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <label className={small}>Qty</label>
                    <input aria-label={`Item ${idx + 1} quantity`} type="number" min="0" step="any" inputMode="decimal" value={r.quantity} onChange={(e) => updateRow(r.id, { quantity: e.target.value })} className={inputCls(!!errors[`q-${r.id}`])} />
                    {errors[`q-${r.id}`] && <p className="mt-1 text-xs text-rose-600">{errors[`q-${r.id}`]}</p>}
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <label className={small}>Unit price</label>
                    <input aria-label={`Item ${idx + 1} unit price`} type="number" min="0" step="0.01" inputMode="decimal" placeholder="0.00" value={r.unitPrice} onChange={(e) => updateRow(r.id, { unitPrice: e.target.value })} className={inputCls(!!errors[`p-${r.id}`])} />
                    {errors[`p-${r.id}`] && <p className="mt-1 text-xs text-rose-600">{errors[`p-${r.id}`]}</p>}
                  </div>
                  <div className="col-span-3 sm:col-span-2">
                    <label className={small}>Amount</label>
                    <div className="py-2.5 text-sm font-semibold sm:text-right tabular-nums">{formatCurrency(amount)}</div>
                  </div>
                  <button type="button" onClick={() => setRows((p) => p.filter((x) => x.id !== r.id))} disabled={rows.length === 1} aria-label={`Remove item ${idx + 1}`}
                    className="col-span-1 flex justify-center pt-3 sm:pt-3 text-rose-500 hover:text-rose-700 disabled:opacity-30 disabled:cursor-not-allowed self-end sm:self-start">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 items-start">
          <Field label="Notes">
            {(a) => <textarea {...a} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputCls()} placeholder="Payment terms, bank details, thank-you note…" />}
          </Field>
          {/* Auto-calculated totals */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 space-y-2 text-sm" aria-live="polite">
            <div className="flex justify-between"><span className="text-slate-500">Subtotal</span><span className="tabular-nums">{formatCurrency(totals.subtotal)}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Tax ({Number(taxRate) || 0}%)</span><span className="tabular-nums">{formatCurrency(totals.tax)}</span></div>
            <div className="flex justify-between font-bold text-base pt-2 border-t border-slate-200 dark:border-slate-700">
              <span>Grand total</span><span className="tabular-nums">{formatCurrency(totals.total)}</span>
            </div>
          </div>
        </div>
      </form>
    </Modal>
  );
};
