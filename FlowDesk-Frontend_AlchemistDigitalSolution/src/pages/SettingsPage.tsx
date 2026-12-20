import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import { passwordChecks, passwordScore } from '../lib/utils';
import { Field, inputCls } from '../components/ui/Form';
import { usePageTitle } from '../hooks/usePageTitle';

export const SettingsPage: React.FC = () => {
  usePageTitle('Settings');
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState(user?.name ?? '');
  const [company, setCompany] = useState(user?.company ?? '');
  const [profileErr, setProfileErr] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [pwErrors, setPwErrors] = useState<Record<string, string | undefined>>({});
  const [savingPw, setSavingPw] = useState(false);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return setProfileErr('Please enter your full name.');
    setProfileErr('');
    setSavingProfile(true);
    try {
      updateUser(await api.updateProfile({ name: name.trim(), company: company.trim() }));
      showToast('Profile updated', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update profile', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const v: Record<string, string | undefined> = {};
    if (!current) v.current = 'Enter your current password.';
    if (passwordScore(next) < 4) v.next = 'Use 8+ characters with upper & lower case letters and a number.';
    if (confirm !== next) v.confirm = 'Passwords do not match.';
    setPwErrors(v);
    if (Object.keys(v).length) return;
    setSavingPw(true);
    try {
      await api.changePassword(current, next);
      showToast('Password changed', 'success');
      setCurrent(''); setNext(''); setConfirm('');
    } catch (err) {
      setPwErrors({ current: err instanceof Error ? err.message : 'Could not change password' });
    } finally {
      setSavingPw(false);
    }
  };

  const checks = passwordChecks(next);

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Manage your profile and password.</p>
      </div>

      <form onSubmit={saveProfile} noValidate className="card p-5 sm:p-6 space-y-4">
        <h2 className="font-bold">Profile</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Full name" required error={profileErr}>{(a) => <input {...a} value={name} onChange={(e) => setName(e.target.value)} className={inputCls(!!profileErr)} />}</Field>
          <Field label="Company">{(a) => <input {...a} value={company} onChange={(e) => setCompany(e.target.value)} className={inputCls()} />}</Field>
          <Field label="Email" hint="Email cannot be changed here.">{(a) => <input {...a} value={user?.email ?? ''} disabled className={`${inputCls()} opacity-60`} />}</Field>
          <Field label="Role">{(a) => <input {...a} value={user?.role === 'admin' ? 'Agency Admin' : 'Client'} disabled className={`${inputCls()} opacity-60`} />}</Field>
        </div>
        <div className="flex justify-end"><button className="btn-primary" disabled={savingProfile}>{savingProfile && <Loader2 className="w-4 h-4 animate-spin" />} Save profile</button></div>
      </form>

      <form onSubmit={savePassword} noValidate className="card p-5 sm:p-6 space-y-4">
        <h2 className="font-bold">Change password</h2>
        <Field label="Current password" error={pwErrors.current}>{(a) => <input {...a} type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} className={inputCls(!!pwErrors.current)} />}</Field>
        <Field label="New password" error={pwErrors.next} hint={next ? `${[checks.length && '8+ chars', checks.upper && 'uppercase', checks.lower && 'lowercase', checks.number && 'number'].filter(Boolean).join(' · ') || 'Keep typing…'}` : undefined}>
          {(a) => <input {...a} type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} className={inputCls(!!pwErrors.next)} />}
        </Field>
        <Field label="Confirm new password" error={pwErrors.confirm}>{(a) => <input {...a} type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={inputCls(!!pwErrors.confirm)} />}</Field>
        <div className="flex justify-end"><button className="btn-primary" disabled={savingPw}>{savingPw && <Loader2 className="w-4 h-4 animate-spin" />} Update password</button></div>
      </form>
    </div>
  );
};
