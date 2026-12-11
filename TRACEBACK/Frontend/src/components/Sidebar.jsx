import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderSearch,
  FilePlus2,
  ShieldAlert,
  Terminal,
  BrainCircuit,
  FileText,
  Settings,
  X,
  Radar,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { cn } from '../utils/cn';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/investigations', label: 'Investigations', icon: FolderSearch },
  {
    to: '/investigations/new',
    label: 'New Investigation',
    icon: FilePlus2,
    roles: ['Administrator', 'Investigator'],
  },
  { to: '/evidence', label: 'Digital Evidence', icon: ShieldAlert },
  { to: '/logs', label: 'Log Analysis', icon: Terminal },
  { to: '/ai-analysis', label: 'AI Root Cause', icon: BrainCircuit },
  { to: '/reports', label: 'Reports', icon: FileText },
  { to: '/settings', label: 'Settings & Audit', icon: Settings },
];

export function Sidebar({ open, onClose }) {
  const { user } = useAuth();

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.roles || (user && item.roles.includes(user.role))
  );

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 border-r border-soc-border bg-soc-surface flex flex-col transition-transform duration-200 lg:static lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex h-16 items-center justify-between px-5 border-b border-soc-border">
          <NavLink to="/dashboard" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-violet-600 text-white shadow-md shadow-blue-950/40">
              <Radar className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-sm font-bold tracking-wider text-soc-text">
                TRACEBACK
              </span>
              <span className="block text-[10px] font-medium uppercase tracking-widest text-blue-400">
                SOC & RCA Platform
              </span>
            </div>
          </NavLink>
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden rounded-lg p-1.5 text-soc-muted hover:text-soc-text"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/investigations'}
                onClick={onClose}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-blue-600/15 text-blue-400 border border-blue-500/30'
                      : 'text-soc-muted hover:text-soc-text hover:bg-slate-500/10 border border-transparent'
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-soc-border">
          <div className="rounded-lg border border-soc-border bg-soc-elevated p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-soc-muted">
              Integrity Policy
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-soc-muted">
              Evidence files are SHA-256 sealed. AI findings require human verification.
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}
