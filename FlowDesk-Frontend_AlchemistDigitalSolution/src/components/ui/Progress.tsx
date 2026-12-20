import React from 'react';

export const ProgressBar: React.FC<{
  value: number;
  size?: 'sm' | 'md';
  tone?: 'brand' | 'success' | 'warn';
  label?: string;
}> = ({ value, size = 'sm', tone = 'brand', label }) => {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const color = { brand: 'bg-indigo-600', success: 'bg-emerald-500', warn: 'bg-amber-500' }[tone];
  return (
    <div
      role="progressbar"
      aria-valuenow={v}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={`w-full ${size === 'sm' ? 'h-1.5' : 'h-2.5'} bg-slate-200 dark:bg-slate-700/80 rounded-full overflow-hidden`}
    >
      <div className={`h-full ${color} rounded-full transition-all duration-500`} style={{ width: `${v}%` }} />
    </div>
  );
};
