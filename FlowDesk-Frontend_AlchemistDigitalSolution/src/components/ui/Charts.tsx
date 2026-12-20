import React, { useState } from 'react';
import { formatCurrency } from '../../lib/utils';

/* ---------------------------- Stacked bar chart ---------------------------- */

export interface BarDatum {
  label: string;
  paid: number;
  outstanding: number;
}

export const RevenueBarChart: React.FC<{ data: BarDatum[] }> = ({ data }) => {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.paid + d.outstanding));
  // round the axis up to a "nice" number
  const mag = Math.pow(10, Math.floor(Math.log10(max)));
  const top = Math.ceil(max / mag) * mag;
  const ticks = [1, 0.75, 0.5, 0.25, 0].map((f) => top * f);
  const hasData = data.some((d) => d.paid + d.outstanding > 0);

  return (
    <div>
      <div className="flex gap-3 h-52">
        <div className="flex flex-col justify-between text-[10px] text-slate-400 text-right pb-6 pt-1 w-9 shrink-0" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t}>{t >= 1000 ? `${t / 1000}k` : t}</span>
          ))}
        </div>
        <div className="relative flex-1">
          <div className="absolute inset-x-0 top-1 bottom-6 flex flex-col justify-between" aria-hidden="true">
            {ticks.map((t) => (
              <div key={t} className="border-t border-dashed border-slate-200 dark:border-slate-800" />
            ))}
          </div>
          <div className="absolute inset-0 flex items-end gap-2 sm:gap-4 pb-6 pt-1">
            {data.map((d, i) => {
              const total = d.paid + d.outstanding;
              const h = (total / top) * 100;
              return (
                <div
                  key={d.label}
                  className="relative flex-1 h-full flex flex-col justify-end items-center"
                  onMouseEnter={() => setActive(i)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  tabIndex={0}
                  role="img"
                  aria-label={`${d.label}: ${formatCurrency(d.paid, true)} paid, ${formatCurrency(d.outstanding, true)} outstanding`}
                >
                  {active === i && total > 0 && (
                    <div className="absolute z-10 -top-1 -translate-y-full left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[11px] font-medium px-2.5 py-1.5 shadow-lg pointer-events-none">
                      <div className="font-semibold">{d.label}</div>
                      <div>Paid {formatCurrency(d.paid, true)}</div>
                      <div>Outstanding {formatCurrency(d.outstanding, true)}</div>
                    </div>
                  )}
                  <div className="w-full max-w-[44px] flex flex-col justify-end rounded-t-lg overflow-hidden" style={{ height: `${h}%` }}>
                    <div className="bg-amber-400 dark:bg-amber-500 transition-all duration-500" style={{ height: total ? `${(d.outstanding / total) * 100}%` : 0 }} />
                    <div className="bg-gradient-to-t from-indigo-600 to-violet-500 transition-all duration-500" style={{ height: total ? `${(d.paid / total) * 100}%` : 0 }} />
                  </div>
                  <span className="absolute -bottom-6 text-xs font-medium text-slate-500 dark:text-slate-400">{d.label}</span>
                </div>
              );
            })}
          </div>
          {!hasData && (
            <div className="absolute inset-0 flex items-center justify-center text-sm text-slate-400">No invoice data yet</div>
          )}
        </div>
      </div>
      <div className="flex items-center gap-4 mt-3 text-xs text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm bg-indigo-600" /> Paid</span>
        <span className="inline-flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm bg-amber-400" /> Outstanding</span>
      </div>
    </div>
  );
};

/* -------------------------------- Donut --------------------------------- */

export interface DonutSlice {
  label: string;
  value: number;
  color: string; // any CSS colour
}

export const DonutChart: React.FC<{ data: DonutSlice[]; centerLabel: string }> = ({ data, centerLabel }) => {
  const total = data.reduce((s, d) => s + d.value, 0);
  const r = 15.915; // circumference = 100
  let offset = 25; // start at 12 o'clock
  return (
    <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-5">
      <div className="relative w-36 h-36 shrink-0">
        <svg viewBox="0 0 36 36" className="w-full h-full -rotate-0" role="img" aria-label={`${centerLabel}: ${total}`}>
          <circle cx="18" cy="18" r={r} fill="none" strokeWidth="4" className="stroke-slate-100 dark:stroke-slate-800" />
          {total > 0 &&
            data.map((d) => {
              const pct = (d.value / total) * 100;
              const el = (
                <circle
                  key={d.label}
                  cx="18"
                  cy="18"
                  r={r}
                  fill="none"
                  stroke={d.color}
                  strokeWidth="4"
                  strokeDasharray={`${pct} ${100 - pct}`}
                  strokeDashoffset={offset}
                />
              );
              offset -= pct;
              return d.value > 0 ? el : null;
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-extrabold leading-none">{total}</span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{centerLabel}</span>
        </div>
      </div>
      <ul className="space-y-2 text-sm w-full">
        {data.map((d) => (
          <li key={d.label} className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <i className="w-2.5 h-2.5 rounded-full" style={{ background: d.color }} />
              {d.label}
            </span>
            <span className="font-semibold">{d.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
