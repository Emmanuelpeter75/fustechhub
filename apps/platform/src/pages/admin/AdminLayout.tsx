import { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { LogoutDialog } from './LogoutDialog';

const NAV = [
  { href: '/admin', label: 'Overview', icon: 'dashboard' },
  { href: '/admin/students', label: 'Student Management', icon: 'groups' },
  { href: '/admin/updates', label: 'Updates Management', icon: 'campaign' },
  { href: '/admin/accommodation', label: 'Accommodation Management', icon: 'apartment' },
  { href: '/admin/agents', label: 'Agent Management', icon: 'real_estate_agent' },
  { href: '/admin/hod', label: 'HOD Management', icon: 'school' },
  { href: '/admin/campusly', label: 'Campusly AI', icon: 'auto_awesome' },
  { href: '/admin/settings', label: 'Admin Settings', icon: 'settings' },
];

const TITLES: Record<string, string> = {
  '/admin': 'Overview',
  '/admin/students': 'Students',
  '/admin/updates': 'Updates',
  '/admin/accommodation': 'Accommodation',
  '/admin/agents': 'Agents',
  '/admin/hod': 'HOD Management',
  '/admin/campusly': 'Campusly AI',
  '/admin/settings': 'Settings',
};

function NavList({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <nav aria-label="Admin" className="flex flex-col gap-1">
      {NAV.map((item) => {
        const active = item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            to={item.href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-3 font-label text-label-lg transition-colors ${
              active ? 'bg-electric-blue text-light-on-primary' : 'text-light-on-primary-container hover:bg-white/10'
            }`}
          >
            <span className="material-symbols-outlined" aria-hidden="true">{item.icon}</span>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarFooter({ onLogout }: { onLogout: () => void }) {
  return (
    <div className="mt-auto flex items-center justify-between gap-2 border-t border-white/10 pt-4">
      <span className="font-label text-label-md text-light-on-primary-container">Platform Admin</span>
      <button type="button" onClick={onLogout} aria-label="Log out" className="rounded-full p-2 text-light-on-primary-container hover:bg-white/10">
        <span className="material-symbols-outlined" aria-hidden="true">logout</span>
      </button>
    </div>
  );
}

export function AdminLayout() {
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-light-surface text-light-on-surface">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-6 bg-hero-top p-4 md:flex">
        <p className="px-3 pt-2 font-headline text-title-md text-light-on-primary">FUSTECHHub Admin</p>
        <NavList pathname={pathname} />
        <SidebarFooter onLogout={() => setLogoutOpen(true)} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-light-outline-variant bg-light-surface-container-lowest px-4 py-3">
          <button type="button" onClick={() => setMenuOpen(true)} aria-label="Open menu" className="rounded-full p-1.5 text-light-primary hover:bg-light-surface-container md:hidden">
            <span className="material-symbols-outlined" aria-hidden="true">menu</span>
          </button>
          <div className="flex-1">
            <h1 className="font-headline text-title-md text-light-primary">{TITLES[pathname] ?? 'Admin'}</h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">FUSTECHHub Admin</p>
          </div>
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-tint text-electric-blue">
            <span className="material-symbols-outlined" aria-hidden="true">admin_panel_settings</span>
          </span>
        </header>

        <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-5">
          <Outlet />
        </main>
      </div>

      {menuOpen ? (
        <div className="fixed inset-0 z-50 md:hidden" onClick={() => setMenuOpen(false)}>
          <div className="absolute inset-0 bg-black/50" />
          <div className="relative flex h-full w-72 max-w-[85%] flex-col gap-6 bg-hero-top p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-3 pt-2">
              <p className="font-headline text-title-md text-light-on-primary">FUSTECHHub Admin</p>
              <button type="button" onClick={() => setMenuOpen(false)} aria-label="Close menu" className="text-light-on-primary-container">
                <span className="material-symbols-outlined" aria-hidden="true">close</span>
              </button>
            </div>
            <NavList pathname={pathname} onNavigate={() => setMenuOpen(false)} />
            <SidebarFooter onLogout={() => { setMenuOpen(false); setLogoutOpen(true); }} />
          </div>
        </div>
      ) : null}

      {logoutOpen ? <LogoutDialog onCancel={() => setLogoutOpen(false)} /> : null}
    </div>
  );
}
