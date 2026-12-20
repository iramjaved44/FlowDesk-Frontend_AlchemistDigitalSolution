import React from 'react';
import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { usePageTitle } from '../hooks/usePageTitle';

export const NotFoundPage: React.FC = () => {
  usePageTitle('Page not found');
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="text-center max-w-sm">
        <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
          <Compass className="w-7 h-7" />
        </div>
        <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">404</p>
        <h1 className="text-2xl font-bold mt-1">Page not found</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">The page you’re looking for doesn’t exist or has moved.</p>
        <div className="mt-6 flex justify-center gap-2">
          <Link to="/" className="btn-secondary">Home</Link>
          <Link to="/dashboard" className="btn-primary">Go to dashboard</Link>
        </div>
      </div>
    </div>
  );
};
