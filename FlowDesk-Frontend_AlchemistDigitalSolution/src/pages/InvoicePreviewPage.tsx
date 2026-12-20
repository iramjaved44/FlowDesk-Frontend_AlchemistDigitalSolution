import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Layers, Pencil, Printer, Send } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import { useAsync } from '../hooks/useAsync';
import { usePageTitle } from '../hooks/usePageTitle';
import { Invoice, InvoiceStatus } from '../types';
import { ErrorState } from '../components/ui/States';
import { Skeleton } from '../components/ui/Skeleton';
import { calcInvoiceTotals, daysUntil, effectiveInvoiceStatus, formatCurrency, formatDate } from '../lib/utils';

/** The printed invoice is always light, so it uses fixed (non dark-mode) colours */
const PILL: Record<InvoiceStatus, string> = {
  Draft: 'bg-slate-100 text-slate-600 border-slate-300',
  Sent: 'bg-sky-50 text-sky-700 border-sky-300',
  Paid: 'bg-emerald-50 text-emerald-700 border-emerald-300',
  Overdue: 'bg-rose-50 text-rose-700 border-rose-300',
};

export const InvoicePreviewPage: React.FC = () => {
  const { id = '' } = useParams<{ id: string }>();
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { data: invoice, setData, loading, error, reload } = useAsync<Invoice>(() => api.getInvoiceById(id), [id, user?.id]);
  const [updating, setUpdating] = useState(false);

  // the browser uses the page title as the default PDF file name
  usePageTitle(invoice ? invoice.invoiceNumber : 'Invoice');

  const changeStatus = async (status: InvoiceStatus) => {
    if (!invoice) return;
    setUpdating(true);
    try {
      setData(await api.updateInvoiceStatus(invoice.id, status));
      showToast(`Invoice marked as ${status}`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update invoice', 'error');
    } finally {
      setUpdating(false);
    }
  };

  if (loading && !invoice) {
    return (
      <div className="space-y-6 max-w-3xl mx-auto" aria-busy="true">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-[560px] w-full !rounded-2xl" />
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="space-y-4 max-w-3xl mx-auto">
        <Link to="/invoices" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600"><ArrowLeft className="w-4 h-4" /> Back to Invoices</Link>
        <ErrorState message={error ?? 'Invoice not found.'} onRetry={() => reload()} />
      </div>
    );
  }

  const { subtotal, tax, total } = calcInvoiceTotals(invoice);
  const status = effectiveInvoiceStatus(invoice);
  const isPaid = status === 'Paid';
  const daysOver = status === 'Overdue' ? Math.abs(daysUntil(invoice.dueDate)) : 0;

  return (
    <div className="space-y-6">
      {/* Toolbar (hidden when printing) */}
      <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-3 no-print">
        <Link to="/invoices" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600">
          <ArrowLeft className="w-4 h-4" /> Back to Invoices
        </Link>
        <div className="flex flex-wrap gap-2">
          {isAdmin && (
            <>
              <button onClick={() => navigate('/invoices', { state: { editId: invoice.id } })} className="btn-secondary"><Pencil className="w-4 h-4" /> Edit</button>
              {status === 'Draft' && <button disabled={updating} onClick={() => changeStatus('Sent')} className="btn-secondary"><Send className="w-4 h-4" /> Mark as sent</button>}
              {(status === 'Sent' || status === 'Overdue') && (
                <button disabled={updating} onClick={() => changeStatus('Paid')} className="btn-secondary !text-emerald-700 dark:!text-emerald-400"><CheckCircle2 className="w-4 h-4" /> Mark as paid</button>
              )}
            </>
          )}
          <button onClick={() => window.print()} className="btn-primary"><Printer className="w-4 h-4" /> Print / Save as PDF</button>
        </div>
      </div>

      {/* Print-ready A4 sheet */}
      <article
        aria-label={`Invoice ${invoice.invoiceNumber}`}
        className="print-container relative max-w-3xl mx-auto bg-white text-slate-900 border border-slate-200 rounded-2xl shadow-lg p-6 sm:p-12 overflow-hidden"
      >
        {isPaid && (
          <div aria-hidden="true" className="pointer-events-none absolute right-6 top-40 sm:right-12 sm:top-44 -rotate-12 border-4 border-emerald-500/60 text-emerald-500/60 rounded-xl px-5 py-1 text-3xl sm:text-4xl font-black tracking-widest">
            PAID
          </div>
        )}

        <header className="flex flex-col sm:flex-row justify-between gap-6 pb-8 border-b border-slate-200 avoid-break">
          <div>
            <div className="flex items-center gap-2 font-extrabold text-2xl text-slate-900 mb-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white"><Layers className="w-4 h-4" /></div>
              FlowDesk Studio
            </div>
            <p className="text-sm text-slate-500">Digital Product &amp; Software Agency</p>
            <p className="text-sm text-slate-500">billing@flowdesk.io</p>
          </div>
          <div className="sm:text-right">
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 mb-1">INVOICE</h1>
            <p className="text-sm font-semibold text-slate-700">{invoice.invoiceNumber}</p>
            <span className={`inline-block mt-2 px-3 py-0.5 rounded-full text-xs font-semibold border ${PILL[status]}`}>{status}</span>
          </div>
        </header>

        <section className="grid sm:grid-cols-2 gap-6 py-8 border-b border-slate-200 text-sm avoid-break">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">Billed To</p>
            <p className="font-bold text-slate-900">{invoice.clientCompany}</p>
            <p className="text-slate-600">{invoice.clientName}</p>
            <p className="text-slate-500">{invoice.clientEmail}</p>
          </div>
          <dl className="sm:text-right space-y-1">
            <div><dt className="inline text-slate-500">Issue date: </dt><dd className="inline font-semibold">{formatDate(invoice.issueDate)}</dd></div>
            <div><dt className="inline text-slate-500">Due date: </dt><dd className="inline font-semibold">{formatDate(invoice.dueDate)}</dd></div>
            {invoice.projectName && <div><dt className="inline text-slate-500">Project: </dt><dd className="inline font-semibold">{invoice.projectName}</dd></div>}
            {daysOver > 0 && <div className="text-rose-600 font-semibold">{daysOver} days overdue</div>}
          </dl>
        </section>

        <section className="py-8 overflow-x-auto">
          <table className="w-full text-sm text-left min-w-[480px]">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th scope="col" className="py-3 pr-2 w-8">#</th>
                <th scope="col" className="py-3">Description</th>
                <th scope="col" className="py-3 text-right">Qty</th>
                <th scope="col" className="py-3 text-right">Unit Price</th>
                <th scope="col" className="py-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoice.items.map((item, i) => (
                <tr key={item.id}>
                  <td className="py-3.5 pr-2 text-slate-400">{i + 1}</td>
                  <td className="py-3.5 font-medium text-slate-800">{item.description}</td>
                  <td className="py-3.5 text-right text-slate-600 tabular-nums">{item.quantity}</td>
                  <td className="py-3.5 text-right text-slate-600 tabular-nums">{formatCurrency(Number(item.unitPrice))}</td>
                  <td className="py-3.5 text-right font-semibold text-slate-900 tabular-nums">{formatCurrency(Number(item.quantity) * Number(item.unitPrice))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="flex justify-end pt-4 border-t border-slate-200 avoid-break">
          <div className="w-full max-w-xs space-y-2 text-sm">
            <div className="flex justify-between text-slate-600"><span>Subtotal</span><span className="tabular-nums">{formatCurrency(subtotal)}</span></div>
            <div className="flex justify-between text-slate-600"><span>Tax ({invoice.taxRate}%)</span><span className="tabular-nums">{formatCurrency(tax)}</span></div>
            <div className="flex justify-between text-lg font-extrabold text-slate-900 pt-2 border-t border-slate-200">
              <span>{isPaid ? 'Total Paid' : 'Total Due'}</span><span className="tabular-nums">{formatCurrency(total)}</span>
            </div>
          </div>
        </section>

        {invoice.notes && (
          <section className="mt-10 pt-6 border-t border-slate-200 text-xs text-slate-500 avoid-break">
            <p className="font-bold text-slate-700 mb-1">Notes</p>
            <p className="whitespace-pre-line">{invoice.notes}</p>
          </section>
        )}

        <footer className="mt-10 pt-6 border-t border-slate-100 text-center text-[11px] text-slate-400">
          FlowDesk Studio · billing@flowdesk.io · Thank you for your business
        </footer>
      </article>
    </div>
  );
};
