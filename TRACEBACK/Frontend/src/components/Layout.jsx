import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Navbar } from './Navbar';

const TITLE_MAP = {
  '/dashboard': 'Security Operations Dashboard',
  '/investigations': 'Investigations',
  '/investigations/new': 'Open New Investigation',
  '/evidence': 'Digital Evidence Vault',
  '/logs': 'Intelligent Log Analysis',
  '/ai-analysis': 'AI Root Cause Engine',
  '/reports': 'Investigation Reports',
  '/settings': 'Settings & Audit Trail',
};

export function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  const pageTitle =
    TITLE_MAP[location.pathname] ||
    (location.pathname.startsWith('/investigations/') ? 'Investigation Workspace' : 'TRACEBACK');

  return (
    <div className="min-h-screen flex bg-soc-bg text-soc-text">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar onMenuClick={() => setSidebarOpen(true)} pageTitle={pageTitle} />
        <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
