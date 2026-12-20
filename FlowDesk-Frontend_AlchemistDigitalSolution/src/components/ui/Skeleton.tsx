import React from 'react';

export const Skeleton: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800 ${className}`} aria-hidden="true" />
);

export const SkeletonCard: React.FC = () => (
  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5" aria-busy="true">
    <Skeleton className="h-4 w-24 mb-3" />
    <Skeleton className="h-7 w-16 mb-2" />
    <Skeleton className="h-3 w-32 !bg-slate-100 dark:!bg-slate-800/60" />
  </div>
);

export const SkeletonProjectCard: React.FC = () => (
  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3" aria-busy="true">
    <div className="flex justify-between">
      <Skeleton className="h-5 w-16" />
      <Skeleton className="h-5 w-14" />
    </div>
    <Skeleton className="h-5 w-3/4" />
    <Skeleton className="h-3 w-1/3" />
    <Skeleton className="h-10 w-full" />
    <Skeleton className="h-2 w-full" />
  </div>
);

export const SkeletonRows: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <div className="divide-y divide-slate-100 dark:divide-slate-800" aria-busy="true">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="flex items-center gap-4 px-5 py-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 flex-1" />
        <Skeleton className="h-4 w-20 hidden sm:block" />
        <Skeleton className="h-6 w-16" />
      </div>
    ))}
  </div>
);

export const SkeletonKanban: React.FC = () => (
  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4" aria-busy="true">
    {Array.from({ length: 4 }).map((_, c) => (
      <div key={c} className="rounded-2xl bg-slate-100/80 dark:bg-slate-900/70 p-3.5 space-y-3 min-h-[200px]">
        <Skeleton className="h-4 w-24" />
        {Array.from({ length: c % 2 ? 1 : 2 }).map((_, i) => (
          <Skeleton key={i} className="h-24 w-full !rounded-xl" />
        ))}
      </div>
    ))}
  </div>
);
