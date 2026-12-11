import { Menu, Moon, Sun, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Badge } from './ui/badge';
import { Button } from './ui/button';

export function Navbar({ onMenuClick, pageTitle = 'Operations Center' }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-soc-border bg-soc-surface/90 backdrop-blur-md px-4 lg:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="lg:hidden rounded-lg p-2 text-soc-muted hover:text-soc-text hover:bg-slate-500/10"
          aria-label="Toggle navigation"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-sm sm:text-base font-semibold text-soc-text">{pageTitle}</h1>
          <p className="hidden sm:block text-[11px] text-soc-muted">
            Digital Forensics & Root Cause Intelligence
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <div className="hidden md:flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-400">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Session Active</span>
        </div>

        <Button
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          aria-label="Toggle color theme"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>

        {user && (
          <div className="flex items-center gap-2.5 pl-2 border-l border-soc-border">
            <div className="hidden sm:block text-right">
              <div className="text-xs font-medium text-soc-text">{user.name}</div>
              <div className="text-[11px] text-soc-muted">{user.email}</div>
            </div>
            <Badge variant="violet">{user.role}</Badge>
            <Button
              variant="ghost"
              size="icon"
              onClick={logout}
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>
    </header>
  );
}
