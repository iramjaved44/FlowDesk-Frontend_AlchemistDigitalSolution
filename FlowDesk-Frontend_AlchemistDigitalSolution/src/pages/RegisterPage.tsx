import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Layers, Loader2, AlertCircle, Check, Info } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { isValidEmail, passwordChecks, passwordScore } from '../lib/utils';
import { Field, inputCls } from '../components/ui/Form';
import { usePageTitle } from '../hooks/usePageTitle';

type Errors = Partial<Record<'name' | 'email' | 'password' | 'confirm', string>>;

export const RegisterPage: React.FC = () => {
  usePageTitle('Create account');
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  const checks = passwordChecks(password);
  const score = passwordScore(password);

  const validate = (): Errors => {
    const out: Errors = {};
    if (name.trim().length < 2) out.name = 'Please enter your full name.';
    if (!email.trim()) out.email = 'Email is required.';
    else if (!isValidEmail(email)) out.email = 'Enter a valid email address, e.g. name@company.com.';
    if (!password) out.password = 'Password is required.';
    else if (score < 4) out.password = 'Use at least 8 characters with upper & lower case letters and a number.';
    if (!confirm) out.confirm = 'Please confirm your password.';
    else if (confirm !== password) out.confirm = 'Passwords do not match.';
    return out;
  };

  const touch = (key: keyof Errors) => setErrors((p) => ({ ...p, [key]: validate()[key] }));
  const clear = (key: keyof Errors) => errors[key] && setErrors((p) => ({ ...p, [key]: undefined }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const v = validate();
    setErrors(v);
    if (Object.keys(v).length) return;
    setLoading(true);
    try {
      await register({ name: name.trim(), email: email.trim(), password, company: company.trim() || undefined });
      showToast('Account created successfully!', 'success');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const meterColor = ['bg-slate-200 dark:bg-slate-700', 'bg-rose-500', 'bg-amber-500', 'bg-lime-500', 'bg-emerald-500'][score];

  return (
    <div className="min-h-screen flex items-center justify-center p-4 py-8 bg-slate-50 dark:bg-slate-950">
      <div className="w-full max-w-md card shadow-xl p-6 sm:p-8">
        <div className="text-center mb-6">
          <Link to="/" className="inline-flex items-center gap-2 font-extrabold text-2xl tracking-tight">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center text-white">
              <Layers className="w-5 h-5" />
            </div>
            FlowDesk
          </Link>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">Create your client account</p>
        </div>

        {formError && (
          <div role="alert" className="mb-4 flex items-start gap-2.5 px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="flex items-start gap-2.5 px-3.5 py-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-100 dark:border-indigo-900 text-xs text-indigo-800 dark:text-indigo-200">
            <Info className="w-4 h-4 mt-0.5 shrink-0" />
            <span>This creates a <strong>client account</strong> so you can follow your projects and invoices. Agency admin accounts are created by FlowDesk administrators.</span>
          </div>

          <Field label="Full name" required error={errors.name}>
            {(a) => (
              <input {...a} type="text" autoComplete="name" value={name} placeholder="Fatima Saqib"
                onChange={(e) => { setName(e.target.value); clear('name'); }} onBlur={() => touch('name')}
                className={inputCls(!!errors.name)} />
            )}
          </Field>

          <Field label="Company" hint="Optional">
            {(a) => (
              <input {...a} type="text" autoComplete="organization" value={company} placeholder="Acme Corp"
                onChange={(e) => setCompany(e.target.value)} className={inputCls()} />
            )}
          </Field>

          <Field label="Email address" required error={errors.email}>
            {(a) => (
              <input {...a} type="email" autoComplete="email" value={email} placeholder="name@company.com"
                onChange={(e) => { setEmail(e.target.value); clear('email'); }} onBlur={() => touch('email')}
                className={inputCls(!!errors.email)} />
            )}
          </Field>

          <div>
            <Field label="Password" required error={errors.password}>
              {(a) => (
                <div className="relative">
                  <input {...a} type={showPass ? 'text' : 'password'} autoComplete="new-password" value={password}
                    placeholder="Min. 8 characters"
                    onChange={(e) => { setPassword(e.target.value); clear('password'); }}
                    className={`${inputCls(!!errors.password)} pr-11`} />
                  <button type="button" onClick={() => setShowPass((s) => !s)} aria-pressed={showPass}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              )}
            </Field>
            {password && (
              <div className="mt-2.5">
                <div className="flex gap-1" aria-hidden="true">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className={`h-1 flex-1 rounded-full transition-colors ${i <= score ? meterColor : 'bg-slate-200 dark:bg-slate-700'}`} />
                  ))}
                </div>
                <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  {([
                    ['length', '8+ characters'],
                    ['upper', 'Uppercase letter'],
                    ['lower', 'Lowercase letter'],
                    ['number', 'A number'],
                  ] as const).map(([k, label]) => (
                    <li key={k} className={`flex items-center gap-1.5 ${checks[k] ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                      <Check className="w-3 h-3" /> {label}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <Field label="Confirm password" required error={errors.confirm}>
            {(a) => (
              <input {...a} type={showPass ? 'text' : 'password'} autoComplete="new-password" value={confirm}
                placeholder="Re-enter your password"
                onChange={(e) => { setConfirm(e.target.value); clear('confirm'); }} onBlur={() => touch('confirm')}
                className={inputCls(!!errors.confirm)} />
            )}
          </Field>

          <button type="submit" disabled={loading} className="btn-primary w-full py-3">
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? 'Creating account…' : 'Create Account'}
          </button>
        </form>

        <p className="text-center text-sm text-slate-500 dark:text-slate-400 mt-6">
          Already have an account?{' '}
          <Link to="/login" className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
};
