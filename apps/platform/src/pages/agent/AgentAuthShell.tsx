import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export const agentInput =
  'rounded-xl border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-electric-blue focus:ring-0 focus:outline-none';
export const agentLabel = 'font-label text-label-md text-light-primary';
export const agentSubmit =
  'w-full rounded-xl bg-electric-blue hover:bg-electric-blue-hover text-light-on-primary py-3 font-label text-label-lg transition-colors duration-state-change disabled:opacity-60';

export function AgentBrand({ to = '/agent/login' }: { to?: string }) {
  return (
    <Link to={to} className="flex items-center gap-2.5">
      <img loading="lazy" decoding="async" src="/logo.png" alt="" aria-hidden="true" className="h-9 w-9 shrink-0 rounded-lg object-contain" />
      <div className="flex flex-col">
        <span className="font-headline text-title-md leading-tight text-light-on-primary">FUSTECHHub</span>
        <span className="font-label text-label-sm leading-tight text-sky-bright">Agent Portal</span>
      </div>
    </Link>
  );
}

// Dark gradient page with a centred white card, as in the Agent Portal sign-in screens.
export default function AgentAuthShell({
  children, headerLink, maxWidth = 'max-w-md',
}: { children: ReactNode; headerLink: { to: string; label: string }; maxWidth?: string }) {
  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-hero-top via-navy-deep to-hero-bottom">
      <header className="border-b border-glass-border/30 px-6 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <AgentBrand />
          <Link
            to={headerLink.to}
            className="rounded-full border border-glass-border/70 bg-glass-surface/70 px-4 py-2 font-label text-label-md text-light-on-primary hover:bg-glass-surface"
          >
            {headerLink.label}
          </Link>
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className={`flex w-full ${maxWidth} flex-col gap-6 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-6 shadow-2xl sm:p-8`}>
          {children}
        </div>
      </main>
    </div>
  );
}

export function AgentErrorBox({ message }: { message: string }) {
  return (
    <div role="alert" className="flex items-center gap-2 rounded-xl bg-light-error-container px-4 py-3 font-body text-body-sm text-light-on-error-container">
      <span className="material-symbols-outlined shrink-0 text-[18px]" aria-hidden="true">error</span>
      <span>{message}</span>
    </div>
  );
}

export function PasswordField({
  id, label, value, onChange, placeholder, autoComplete, link,
}: {
  id: string; label: string; value: string; onChange: (v: string) => void;
  placeholder?: string; autoComplete?: string; link?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className={agentLabel}>{label}</label>
        {link}
      </div>
      <PasswordInput id={id} value={value} onChange={onChange} placeholder={placeholder} autoComplete={autoComplete} />
    </div>
  );
}

import { useState } from 'react';
export function PasswordInput({
  id, value, onChange, placeholder, autoComplete,
}: { id: string; value: string; onChange: (v: string) => void; placeholder?: string; autoComplete?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className={`${agentInput} w-full pr-11`}
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? 'Hide password' : 'Show password'}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant hover:text-light-primary"
      >
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{show ? 'visibility_off' : 'visibility'}</span>
      </button>
    </div>
  );
}
