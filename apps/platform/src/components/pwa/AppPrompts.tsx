// apps/platform/src/components/pwa/AppPrompts.tsx (NEW)
// Shows at most one prompt at a time for signed-in students:
//  1. Install the app (Android and desktop: one tap; iPhone: how to add it to the Home Screen).
//  2. Turn on notifications (opt-in, after an explanation). Only offered once the app is installed on iPhone.
import { useEffect, useState } from 'react';
import { useSession } from '../../hooks/useSession';
import { cardClass } from '../../lib/ui';
import { enableNotifications, isInstalled, isIOS, isPushSupported, registerServiceWorker, saveSubscription } from '../../lib/push';

const INSTALL_DISMISSED = 'fustechhub:install-dismissed';
const NOTIFY_DISMISSED = 'fustechhub:notify-dismissed';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function AppPrompts() {
  const { session } = useSession();
  const userId = session?.user.id ?? null;
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installHidden, setInstallHidden] = useState(() => localStorage.getItem(INSTALL_DISMISSED) === '1' || isInstalled());
  const [notifyHidden, setNotifyHidden] = useState(() => localStorage.getItem(NOTIFY_DISMISSED) === '1');
  const [notifyBusy, setNotifyBusy] = useState(false);
  const [notifyError, setNotifyError] = useState<string | null>(null);

  // Capture the browser's install prompt (Android and desktop Chrome or Edge).
  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstallHidden(true);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  // Register the service worker, and refresh the saved subscription if permission was already given.
  useEffect(() => {
    if (!userId || !isPushSupported()) return;
    registerServiceWorker().catch(() => {});
    saveSubscription(userId).catch(() => {});
  }, [userId]);

  if (!userId) return null;

  const showInstall = !installHidden && (installEvent !== null || isIOS());
  const showNotify =
    !showInstall && !notifyHidden && isPushSupported() && Notification.permission === 'default';

  if (!showInstall && !showNotify) return null;

  const cardStyle = `${cardClass} fixed inset-x-4 bottom-24 z-40 mx-auto flex max-w-md flex-col gap-3 p-4 shadow-lg md:bottom-6`;

  if (showInstall) {
    const dismiss = () => {
      localStorage.setItem(INSTALL_DISMISSED, '1');
      setInstallHidden(true);
    };
    return (
      <div role="dialog" aria-label="Install FUSTECHHub" className={cardStyle}>
        <p className="font-title text-title-md text-light-primary">Install FUSTECHHub</p>
        {installEvent ? (
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Add FUSTECHHub to your home screen to open it like an app.
          </p>
        ) : (
          <ol className="list-decimal space-y-1 pl-5 font-body text-body-sm text-light-on-surface-variant">
            <li>Tap the Share button at the bottom of Safari.</li>
            <li>Choose “Add to Home Screen”, then tap Add.</li>
            <li>Open FUSTECHHub from your Home Screen to turn on notifications.</li>
          </ol>
        )}
        <div className="flex gap-2">
          {installEvent ? (
            <button
              type="button"
              onClick={async () => {
                await installEvent.prompt();
                const { outcome } = await installEvent.userChoice;
                if (outcome === 'accepted') setInstallHidden(true);
                setInstallEvent(null);
              }}
              className="flex-1 rounded-full bg-electric-blue px-4 py-2.5 font-label text-label-lg text-light-on-primary hover:bg-electric-blue-hover"
            >
              Install app
            </button>
          ) : null}
          <button type="button" onClick={dismiss} className="flex-1 rounded-full border border-light-outline-variant px-4 py-2.5 font-label text-label-lg text-light-primary">
            Not now
          </button>
        </div>
      </div>
    );
  }

  const dismissNotify = () => {
    localStorage.setItem(NOTIFY_DISMISSED, '1');
    setNotifyHidden(true);
  };

  return (
    <div role="dialog" aria-label="Turn on notifications" className={cardStyle}>
      <p className="font-title text-title-md text-light-primary">Turn on notifications?</p>
      <p className="font-body text-body-sm text-light-on-surface-variant">
        We will notify you when a new update or upcoming event is posted, even when the app is closed. You can turn this off in your browser settings at any time.
      </p>
      {notifyError ? <p role="alert" className="font-body text-body-sm text-light-error">{notifyError}</p> : null}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={notifyBusy}
          onClick={async () => {
            setNotifyBusy(true);
            setNotifyError(null);
            try {
              await enableNotifications(userId);
              setNotifyHidden(true);
            } catch (caught) {
              setNotifyError(caught instanceof Error ? caught.message : 'Notifications could not be turned on.');
            } finally {
              setNotifyBusy(false);
            }
          }}
          className="flex-1 rounded-full bg-electric-blue px-4 py-2.5 font-label text-label-lg text-light-on-primary hover:bg-electric-blue-hover disabled:opacity-60"
        >
          {notifyBusy ? 'Turning on…' : 'Turn on'}
        </button>
        <button type="button" onClick={dismissNotify} className="flex-1 rounded-full border border-light-outline-variant px-4 py-2.5 font-label text-label-lg text-light-primary">
          Not now
        </button>
      </div>
    </div>
  );
}
