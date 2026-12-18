// apps/platform/src/components/auth/AuthShell.tsx
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { InstallAppButton } from '../pwa/InstallAppButton';

interface AuthShellProps {
  children: ReactNode;
  headerRight?: ReactNode;
}

export default function AuthShell({ children, headerRight }: AuthShellProps) {
  return (
    <div className="min-h-screen flex flex-col bg-light-surface">
      <header className="bg-hero-top border-b border-glass-border/30">
        <div className="px-5 py-3.5 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-bright rounded-sm"
          >
            <img loading="lazy" decoding="async" src="/logo.png" alt="" aria-hidden="true" className="w-8 h-8 rounded-lg object-contain shrink-0" />
            <span className="font-headline text-title-md text-light-on-primary leading-none">FUSTECHHub</span>
          </Link>
          <div className="flex items-center gap-2">
            <InstallAppButton compact />
            {headerRight}
          </div>
        </div>
      </header>

      <main className="flex-1 px-5 py-8 flex flex-col">
        <div className="w-full max-w-sm mx-auto flex flex-col gap-6">{children}</div>
      </main>

      <footer className="px-5 py-5 text-center border-t border-light-outline-variant/50">
        <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
          FUSTECHHub is an independent student platform and is not officially affiliated with FUSTECH or LASU.
        </p>
      </footer>
    </div>
  );
}

interface AuthNoticeProps {
  icon: string;
  title: string;
  description: string;
  children?: ReactNode;
}

export function AuthNotice({ icon, title, description, children }: AuthNoticeProps) {
  return (
    <div className="rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-6 flex flex-col items-center text-center gap-4">
      <div className="w-14 h-14 rounded-full bg-sky-tint flex items-center justify-center">
        <span className="material-symbols-outlined text-[28px] text-electric-blue" aria-hidden="true">
          {icon}
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <h2 className="font-headline text-headline-sm text-light-primary">{title}</h2>
        <p className="font-body text-body-md text-light-on-surface-variant text-pretty">{description}</p>
      </div>
      {children}
    </div>
  );
}