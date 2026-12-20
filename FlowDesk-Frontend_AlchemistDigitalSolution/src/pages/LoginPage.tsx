import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Layers, Loader2, Shield, User as UserIcon, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { isMockMode } from '../services/api';
import { isValidEmail } from '../lib/utils';
import { Field, inputCls } from '../components/ui/Form';
import { usePageTitle } from '../hooks/usePageTitle';

interface Errors {
  email?: string;
  password?: string;
}

export const LoginPage: React.FC = () => {
  usePageTitle('Sign in');
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPass, setShowPass] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  const validate = (e = email, p = password): Errors => {
    const out: Errors = {};
    if (!e.trim()) out.email = 'Email is required.';
    else if (!isValidEmail(e)) out.email = 'Enter a valid email address, e.g. name@company.com.';
    if (!p) out.password = 'Password is required.';
    return out;
  };

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setFormError('');
    const v = validate();
    setErrors(v);
    if (Object.keys(v).length) return;
    setLoading(true);
    try {
      await login(email.trim(), password, remember);
      showToast('Welcome back to FlowDesk!', 'success');
      navigate(from, { replace: true });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (role: 'admin' | 'client') => {
    setFormError('');
    setErrors({});
    setEmail(role === 'admin' ? 'admin@flowdesk.io' : 'client@acme.com');
    setPassword(role === 'admin' ? 'Admin@123' : 'Client@123');
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
      <div className="w-full max-w-md card shadow-xl p-6 sm:p-8">
        <div className="text-center mb-7">
          <Link to="/" className="inline-flex items-center gap-2 font-extrabold text-2xl tracking-tight text-slate-900 dark:text-white">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center text-white">
              <Layers className="w-5 h-5" />
            </div>
            FlowDesk
          </Link>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">Sign in to access your agency or client portal</p>
        </div>

        {isMockMode && (
          <div className="mb-6">
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-2 text-center">Demo mode — tap to fill credentials</p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => fillDemo('admin')}
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/70 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-xs font-semibold hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition"
              >
                <Shield className="w-3.5 h-3.5" /> Demo Admin
              </button>
              <button
                type="button"
                onClick={() => fillDemo('client')}
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-violet-200 dark:border-violet-900 bg-violet-50/70 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 text-xs font-semibold hover:bg-violet-100 dark:hover:bg-violet-900/50 transition"
              >
                <UserIcon className="w-3.5 h-3.5" /> Demo Client
              </button>
            </div>
          </div>
        )}

        {formError && (
          <div role="alert" className="mb-4 flex items-start gap-2.5 px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Field label="Email address" error={errors.email}>
            {(a) => (
              <input
                {...a}
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors((p) => ({ ...p, email: validate(e.target.value).email }));
                }}
                onBlur={() => setErrors((p) => ({ ...p, email: validate().email }))}
                placeholder="name@company.com"
                className={inputCls(!!errors.email)}
              />
            )}
          </Field>

          <Field label="Password" error={errors.password}>
            {(a) => (
              <div className="relative">
                <input
                  {...a}
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) setErrors((p) => ({ ...p, password: undefined }));
                  }}
                  placeholder="••••••••"
                  className={`${inputCls(!!errors.password)} pr-11`}
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  aria-pressed={showPass}
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            )}
          </Field>

          <div className="flex items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 select-none cursor-pointer">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Keep me signed in
          </label>
          <Link to="/forgot-password" className="text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:underline">Forgot password?</Link>
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full py-3">
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        <p className="text-center text-sm text-slate-500 dark:text-slate-400 mt-6">
          Don&apos;t have an account?{' '}
          <Link to="/register" className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline">
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
};
