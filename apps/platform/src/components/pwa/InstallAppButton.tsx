// apps/platform/src/components/pwa/InstallAppButton.tsx (NEW)
// Install button used on the home, login and settings pages. Hidden once the app is installed.
import { useState, useSyncExternalStore } from 'react';
import { getInstallSnapshot, isInstalled, promptInstall, subscribeInstall } from '../../lib/install';
import { isIOS } from '../../lib/push';

interface InstallAppButtonProps {
  compact?: boolean;
  className?: string;
}

export function InstallAppButton({ compact = false, className = '' }: InstallAppButtonProps) {
  const deferred = useSyncExternalStore(subscribeInstall, getInstallSnapshot, () => null);
  const [installed, setInstalled] = useState(() => isInstalled());
  const [hint, setHint] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (installed) return null;

  async function onClick() {
    setHint(null);
    if (deferred) {
      setBusy(true);
      try {
        const outcome = await promptInstall();
        if (outcome === 'accepted') setInstalled(true);
      } finally {
        setBusy(false);
      }
      return;
    }
    setHint(
      isIOS()
        ? 'On iPhone: tap the Share button in Safari, then choose “Add to Home Screen”.'
        : 'Open the browser menu and choose “Install app” (Chrome or Edge). Some browsers do not support installing from a website.',
    );
  }

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <button
        type="button"
        onClick={onClick}
        disabled={busy}
        className={`inline-flex items-center justify-center gap-1.5 rounded-full bg-electric-blue font-label text-light-on-primary hover:bg-electric-blue-hover disabled:opacity-60 ${
          compact ? 'px-3.5 py-2 text-label-md' : 'px-5 py-2.5 text-label-lg'
        }`}
      >
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">download</span>
        {busy ? 'Opening…' : 'Install app'}
      </button>
      {hint ? <p role="status" className="font-body text-body-sm text-light-on-surface-variant text-pretty">{hint}</p> : null}
    </div>
  );
}
