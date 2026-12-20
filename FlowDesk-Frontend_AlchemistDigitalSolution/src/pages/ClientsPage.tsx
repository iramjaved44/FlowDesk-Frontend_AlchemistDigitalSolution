import React, { useMemo, useState } from 'react';
import { Plus, Mail, Phone, Search, Users, Pencil, Loader2, X } from 'lucide-react';
import { api } from '../services/api';
import { useAsync } from '../hooks/useAsync';
import { usePageTitle } from '../hooks/usePageTitle';
import { useToast } from '../context/ToastContext';
import { Client } from '../types';
import { StatusBadge } from '../components/Badges';
import { Modal } from '../components/ui/Modal';
import { Field, inputCls } from '../components/ui/Form';
import { EmptyState, ErrorState } from '../components/ui/States';
import { Skeleton } from '../components/ui/Skeleton';
import { formatCurrency, formatDate, isValidEmail } from '../lib/utils';

type Errors = Partial<Record<'name' | 'company' | 'email' | 'phone', string>>;

export const ClientsPage: React.FC = () => {
  usePageTitle('Clients');
  const { showToast } = useToast();
  const { data: clients, loading, error, reload } = useAsync<Client[]>(() => api.getClients(), []);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);

  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [status, setStatus] = useState<Client['status']>('Active');
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  const openForm = (c: Client | null) => {
    setEditing(c);
    setName(c?.name ?? '');
    setCompany(c?.company ?? '');
    setEmail(c?.email ?? '');
    setPhone(c?.phone ?? '');
    setStatus(c?.status ?? 'Active');
    setErrors({});
    setOpen(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v: Errors = {};
    if (name.trim().length < 2) v.name = 'Enter the contact’s name.';
    if (company.trim().length < 2) v.company = 'Enter the company name.';
    if (!isValidEmail(email)) v.email = 'Enter a valid email address.';
    if (phone && !/^[+()\d\s.-]{6,}$/.test(phone)) v.phone = 'Enter a valid phone number.';
    setErrors(v);
    if (Object.keys(v).length) return;
    setSaving(true);
    const payload = { name: name.trim(), company: company.trim(), email: email.trim(), phone: phone.trim(), status };
    try {
      if (editing) await api.updateClient(editing.id, payload);
      else await api.createClient(payload);
      showToast(editing ? 'Client updated' : 'Client added successfully', 'success');
      setOpen(false);
      reload(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save client', 'error');
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (clients ?? []).filter((c) => !q || [c.name, c.company, c.email].some((v) => v.toLowerCase().includes(q)));
  }, [clients, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Clients</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Manage agency client accounts and billing history.</p>
        </div>
        <button onClick={() => openForm(null)} className="btn-primary self-start sm:self-auto"><Plus className="w-4 h-4" /> Add Client</button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search clients…" aria-label="Search clients" className={`${inputCls()} pl-10 !bg-white dark:!bg-slate-900`} />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => reload()} />
      ) : loading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-44 !rounded-2xl" />)}</div>
      ) : (clients ?? []).length === 0 ? (
        <EmptyState icon={<Users className="w-6 h-6" />} title="No clients yet" description="Add your first client to start creating projects and invoices." action={<button onClick={() => openForm(null)} className="btn-primary"><Plus className="w-4 h-4" /> Add client</button>} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={<Search className="w-6 h-6" />} title="No clients match your search" action={<button onClick={() => setSearch('')} className="btn-secondary"><X className="w-4 h-4" /> Clear search</button>} />
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((c) => (
            <div key={c.id} className="card p-5 flex flex-col">
              <div className="flex items-start justify-between gap-2 mb-3">
                <div className="min-w-0">
                  <h3 className="font-bold text-base truncate">{c.company}</h3>
                  <p className="text-sm text-slate-500">{c.name}</p>
                </div>
                <StatusBadge status={c.status} />
              </div>
              <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 mb-4 flex-1">
                <p className="flex items-center gap-2 min-w-0"><Mail className="w-3.5 h-3.5 shrink-0" /> <span className="truncate">{c.email}</span></p>
                <p className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 shrink-0" /> {c.phone || '—'}</p>
                <p className="text-slate-400">Client since {formatDate(c.joinedDate)}</p>
              </div>
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <span>{c.projectsCount} Project{c.projectsCount === 1 ? '' : 's'}</span>
                <span className="font-bold text-slate-900 dark:text-white">{formatCurrency(c.totalBilled, true)} billed</span>
                <button onClick={() => openForm(c)} className="btn-ghost-sm" aria-label={`Edit ${c.company}`}><Pencil className="w-3.5 h-3.5" /> Edit</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Edit Client' : 'Add New Client'}
        footer={
          <>
            <button type="button" onClick={() => setOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" form="client-form" disabled={saving} className="btn-primary">{saving && <Loader2 className="w-4 h-4 animate-spin" />}{editing ? 'Save Changes' : 'Save Client'}</button>
          </>
        }
      >
        <form id="client-form" onSubmit={submit} className="space-y-4" noValidate>
          <Field label="Contact name" required error={errors.name}>{(a) => <input {...a} value={name} onChange={(e) => setName(e.target.value)} className={inputCls(!!errors.name)} />}</Field>
          <Field label="Company" required error={errors.company}>{(a) => <input {...a} value={company} onChange={(e) => setCompany(e.target.value)} className={inputCls(!!errors.company)} />}</Field>
          <Field label="Email address" required error={errors.email}>{(a) => <input {...a} type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls(!!errors.email)} />}</Field>
          <Field label="Phone" error={errors.phone} hint="Optional">{(a) => <input {...a} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls(!!errors.phone)} />}</Field>
          {editing && (
            <Field label="Status">{(a) => <select {...a} value={status} onChange={(e) => setStatus(e.target.value as Client['status'])} className={inputCls()}><option>Active</option><option>Inactive</option></select>}</Field>
          )}
        </form>
      </Modal>
    </div>
  );
};
