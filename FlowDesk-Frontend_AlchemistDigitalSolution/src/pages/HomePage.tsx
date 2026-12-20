import React from 'react';
import { Link } from 'react-router-dom';
import {
  Layers,
  ArrowRight,
  Kanban,
  FileSpreadsheet,
  ShieldCheck,
  Sun,
  Moon,
  CheckCircle2,
  Sparkles,
  Users,
  BarChart3,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

export const HomePage: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/80 dark:bg-slate-950/80 backdrop-blur-md border-b border-slate-200/70 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 font-extrabold text-xl tracking-tight">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-sm">
              <Layers className="w-4 h-4" />
            </div>
            FlowDesk
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#features" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition">Features</a>
            <a href="#roles" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition">Admin & Client</a>
            <a href="#workflow" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition">Workflow</a>
          </nav>

          <div className="flex items-center gap-3">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 transition"
              aria-label="Toggle theme"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm transition"
              >
                Open Portal <ArrowRight className="w-4 h-4" />
              </Link>
            ) : null}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-16 pb-20 sm:pt-24 sm:pb-28">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-100/70 via-transparent to-transparent dark:from-indigo-950/50 pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-100 dark:border-indigo-900 text-indigo-700 dark:text-indigo-300 text-xs font-semibold mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            Built for Modern Agencies & Digital Studios
          </div>
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight max-w-4xl mx-auto leading-[1.1]">
            Manage your projects in{' '}
            <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
              one place.
            </span>
          </h1>
          <p className="mt-6 text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
            Track projects, tasks, milestones and invoices through one secure client portal.
          </p>
          <div className="mt-9 flex flex-col items-center gap-3">
            <Link
              to={isAuthenticated ? '/dashboard' : '/login'}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-lg shadow-indigo-600/20 transition"
            >
              {isAuthenticated ? 'Open FlowDesk' : 'Login to FlowDesk'} <ArrowRight className="w-4 h-4" />
            </Link>
            <p className="text-xs text-slate-500 dark:text-slate-400">One secure login for Admin and Client — we take you to the right dashboard.</p>
          </div>

          {/* Interactive-style Preview Frame */}
          <div className="mt-14 max-w-5xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden text-left">
            <div className="h-10 bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 flex items-center px-4 gap-2">
              <span className="w-3 h-3 rounded-full bg-rose-400" />
              <span className="w-3 h-3 rounded-full bg-amber-400" />
              <span className="w-3 h-3 rounded-full bg-emerald-400" />
              <span className="ml-3 text-xs text-slate-500 dark:text-slate-400 font-medium">app.flowdesk.io/dashboard</span>
            </div>
            <div className="p-6 grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Active Projects', val: '12', sub: '+3 this month' },
                { label: 'Pending Tasks', val: '28', sub: '6 due today' },
                { label: 'Overdue Invoices', val: '1', sub: '$9,936 pending' },
                { label: 'Total Revenue', val: '$84,200', sub: 'Q4 2026' },
              ].map((stat) => (
                <div key={stat.label} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{stat.label}</p>
                  <p className="text-2xl font-bold mt-1">{stat.val}</p>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">{stat.sub}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-20 bg-slate-50 dark:bg-slate-900/40 border-y border-slate-200/70 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <h2 className="text-3xl font-bold tracking-tight">Everything your agency needs to ship faster</h2>
            <p className="mt-3 text-slate-600 dark:text-slate-400">Designed for clarity across desktop, tablet, and mobile devices.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                icon: Kanban,
                title: 'Interactive Kanban Boards',
                desc: 'Drag and drop tasks across To Do, In Progress, Review, and Done with mobile dropdown controls and task comment threads.',
              },
              {
                icon: FileSpreadsheet,
                title: 'Dynamic & Print-Ready Invoices',
                desc: 'Add line items with live subtotal, tax, and grand total math. Export sharp A4 PDFs with one click via clean print CSS.',
              },
              {
                icon: ShieldCheck,
                title: 'Role-Based Access Control',
                desc: 'Separate protected workspaces for Admins and Clients, backed by a clean API service layer ready for your FlowDesk REST API.',
              },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition">
                <div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold mb-2">{title}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Role Comparison */}
      <section id="roles" className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-8">
            <div className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2.5 rounded-xl bg-indigo-600 text-white"><BarChart3 className="w-5 h-5" /></div>
                <h3 className="text-xl font-bold">Admin View</h3>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">Full control over your digital studio operations and billing.</p>
              <ul className="space-y-3 text-sm">
                {[
                  'Manage all clients and contact directories',
                  'Create, filter, and track all agency projects',
                  'Assign tasks and move cards across Kanban columns',
                  'Create & edit dynamic invoices with auto-tax math',
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2.5 rounded-xl bg-violet-600 text-white"><Users className="w-5 h-5" /></div>
                <h3 className="text-xl font-bold">Client View</h3>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">A transparent, distraction-free window into project progress.</p>
              <ul className="space-y-3 text-sm">
                {[
                  'View only assigned projects and live milestones',
                  'Track task statuses and due dates in real time',
                  'Post feedback directly inside task comment threads',
                  'Review and print/download invoices as clean PDFs',
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer id="workflow" className="border-t border-slate-200 dark:border-slate-800 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
            <Layers className="w-4 h-4 text-indigo-600" /> FlowDesk
          </div>
          <p>© 2026 FlowDesk. Made for teams & clients.</p>
        </div>
      </footer>
    </div>
  );
};
