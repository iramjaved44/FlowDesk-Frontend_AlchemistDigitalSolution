import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Layers, Loader2, AlertCircle } from 'lucide-react';
import { api } from '../services/api';
import { isValidEmail } from '../lib/utils';
import { Field, inputCls } from '../components/ui/Form';
import { usePageTitle } from '../hooks/usePageTitle';

export const ForgotPasswordPage: React.FC = () => {
  usePageTitle('Reset password');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!isValidEmail(email)) {
      setError('Enter a valid email address.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await api.forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Something went wrong. Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
      <div className="w-full max-w-md card shadow-xl p-6 sm:p-8">
        <div className="text-center mb-6">
          <Link to="/" className="inline-flex items-center gap-2 font-extrabold text-2xl tracking-tight">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center text-white"><Layers className="w-5 h-5" /></div>
            FlowDesk
          </Link>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">Reset your password</p>
        </div>

        {sent ? (
          <div role="status" className="text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-500" />
            <h2 className="font-bold">Check your inbox</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">If an account exists for <strong>{email}</strong>, we’ve sent instructions to reset your password.</p>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-4">
            {formError && (
              <div role="alert" className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" /> {formError}
              </div>
            )}
            <p className="text-sm text-slate-500 dark:text-slate-400">Enter the email you registered with and we’ll send you a reset link.</p>
            <Field label="Email address" error={error}>
              {(a) => <input {...a} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" className={inputCls(!!error)} />}
            </Field>
            <button type="submit" disabled={loading} className="btn-primary w-full py-3">
              {loading && <Loader2 className="w-4 h-4 animate-spin" />} Send reset link
            </button>
          </form>
        )}

        <Link to="/login" className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-indigo-600"><ArrowLeft className="w-4 h-4" /> Back to login</Link>
      </div>
    </div>
  );
};
