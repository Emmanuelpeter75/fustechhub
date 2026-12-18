import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { signOutAgent } from '../../services/agent';
import { useAgent } from './RequireAgent';

const NAV = [
  { href: '/agent', label: 'Overview', icon: 'dashboard', exact: true },
  { href: '/agent/listings', label: 'My Listings', icon: 'apartment' },
  { href: '/agent/listings/new', label: 'Add New Listing', icon: 'add_home' },
  { href: '/agent/settings', label: 'Account Settings', icon: 'settings' },
];

function isActive(pathname: string, item: (typeof NAV)[number]): boolean {
  if (item.exact) return pathname === item.href;
  if (item.href === '/agent/listings') {
    return pathname.startsWith('/agent/listings') && pathname !== '/agent/listings/new';
  }
  return pathname.startsWith(item.href);
}

function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('') || 'A';
}

function NavList({ pathname, onNavigate, onLogout }: { pathname: string; onNavigate?: () => void; onLogout: () => void }) {
  return (
    <nav aria-label="Agent navigation" className="px-3 py-5">
      <ul className="flex flex-col gap-1">
        {NAV.map((item) => {
          const active = isActive(pathname, item);
          return (
            <li key={item.href}>
              <Link
                to={item.href}
                onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 font-label text-label-lg ${
                  active ? 'bg-glass-surface text-sky-bright' : 'text-light-on-primary-container hover:bg-glass-surface/60'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
        <li>
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left font-label text-label-lg text-light-on-primary-container hover:bg-glass-surface/60"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">logout</span>
            <span>Logout</span>
          </button>
        </li>
      </ul>
    </nav>
  );
}

export function AgentBrandBlock() {
  return (
    <div className="flex items-center gap-3 border-b border-glass-border/30 px-5 py-5">
      <img loading="lazy" decoding="async" src="/logo.png" alt="" aria-hidden="true" className="h-9 w-9 shrink-0 rounded-lg object-contain" />
      <div className="flex flex-col">
        <span className="font-headline text-title-md leading-tight text-light-on-primary">FUSTECHHub</span>
        <span className="font-label text-label-sm leading-tight text-sky-bright">Agent Portal</span>
      </div>
    </div>
  );
}

export default function AgentLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { account } = useAgent();
  const [open, setOpen] = useState(false);

  async function logout() {
    await signOutAgent();
    navigate('/agent/login', { replace: true });
  }

  return (
    <div className="flex min-h-screen overflow-x-hidden bg-light-surface">
      <aside className="hidden min-h-screen w-64 shrink-0 flex-col justify-between border-r border-glass-border/30 bg-hero-top text-light-on-primary lg:flex">
        <div className="flex flex-col">
          <AgentBrandBlock />
          <NavList pathname={pathname} onLogout={logout} />
        </div>
        <div className="flex min-w-0 items-center gap-2.5 border-t border-glass-border/30 p-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-glass-border/60 bg-glass-surface font-label text-label-md text-sky-bright">
            {initials(account.name)}
          </div>
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-label text-label-md text-light-on-primary">{account.name}</span>
            <span className="truncate font-body text-body-sm text-light-on-primary-container">{account.agency_name || account.email}</span>
          </div>
        </div>
      </aside>

      {open ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-hero-top/70" onClick={() => setOpen(false)} aria-hidden="true" />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-hero-top text-light-on-primary">
            <div className="flex items-center justify-between border-b border-glass-border/30 px-5 py-4">
              <span className="font-headline text-title-md text-light-on-primary">FUSTECHHub Agent</span>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="flex h-8 w-8 items-center justify-center rounded-lg text-light-on-primary-container hover:bg-glass-surface">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
              </button>
            </div>
            <NavList pathname={pathname} onNavigate={() => setOpen(false)} onLogout={logout} />
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <AgentPageContext.Provider value={{ openMenu: () => setOpen(true) }}>
          <Outlet />
        </AgentPageContext.Provider>
      </div>
    </div>
  );
}

import { createContext, useContext, type ReactNode } from 'react';
const AgentPageContext = createContext<{ openMenu: () => void }>({ openMenu: () => undefined });

// Page header used by every agent page: menu button on small screens, title and optional action.
export function AgentPageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  const { openMenu } = useContext(AgentPageContext);
  return (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-light-outline-variant/60 bg-light-surface-container-lowest px-4 py-3.5 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button type="button" onClick={openMenu} aria-label="Open agent menu" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-light-outline-variant text-light-primary lg:hidden">
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">menu</span>
        </button>
        <div className="flex min-w-0 flex-col">
          <h1 className="truncate font-headline text-title-lg text-light-primary sm:text-headline-md">{title}</h1>
          {subtitle ? <p className="truncate font-body text-body-sm text-light-on-surface-variant">{subtitle}</p> : null}
        </div>
      </div>
      {action}
    </header>
  );
}
