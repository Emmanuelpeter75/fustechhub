// apps/platform/src/lib/install.ts (NEW)
// Captures the browser's install prompt as soon as the app loads (imported first in main.tsx),
// so the Install button works on every page, including the login page.
import { isInstalled } from './push';

export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferred = event as InstallPromptEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    emit();
  });
}

export function subscribeInstall(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getInstallSnapshot(): InstallPromptEvent | null {
  return deferred;
}

/** Shows the browser's install dialog. Only works after the browser has offered the install prompt. */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferred) return 'unavailable';
  const event = deferred;
  await event.prompt();
  const { outcome } = await event.userChoice;
  deferred = null;
  emit();
  return outcome;
}

export { isInstalled };

// Dismissals last 7 days, then the prompt may show again.
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function isDismissedForWeek(key: string): boolean {
  const until = Number(localStorage.getItem(key) ?? 0);
  return until > Date.now();
}

export function dismissForWeek(key: string): void {
  localStorage.setItem(key, String(Date.now() + WEEK_MS));
}
