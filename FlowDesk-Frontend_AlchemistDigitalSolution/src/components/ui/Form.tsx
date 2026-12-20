import React, { useId } from 'react';

/** Shared input styling; pass `invalid` for the red inline-error state */
export const inputCls = (invalid?: boolean) =>
  `w-full px-3.5 py-2.5 rounded-xl border bg-slate-50 dark:bg-slate-800 text-sm placeholder:text-slate-400 transition focus:outline-none focus:ring-2 ${
    invalid
      ? 'border-rose-400 dark:border-rose-700 focus:ring-rose-500'
      : 'border-slate-200 dark:border-slate-700 focus:ring-indigo-500'
  }`;

interface FieldProps {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  className?: string;
  /** render-prop receives the ids/aria props to spread onto the control */
  children: (a: { id: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }) => React.ReactNode;
}

export const Field: React.FC<FieldProps> = ({ label, error, hint, required, className = '', children }) => {
  const id = useId();
  const msgId = `${id}-msg`;
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-medium mb-1.5">
        {label}
        {required && <span className="text-rose-500 ml-0.5" aria-hidden="true">*</span>}
      </label>
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': error || hint ? msgId : undefined })}
      {error ? (
        <p id={msgId} role="alert" className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
          {error}
        </p>
      ) : hint ? (
        <p id={msgId} className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          {hint}
        </p>
      ) : null}
    </div>
  );
};
