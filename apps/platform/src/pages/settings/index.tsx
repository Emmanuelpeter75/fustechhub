// apps/platform/src/pages/settings/index.tsx (replace)
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useMyProfile } from '../../hooks/useMyProfile';
import { getStoredTheme, setTheme, type ThemeMode } from '../../lib/theme';
import {
  listBlockedStudents,
  setThemePreference,
  unblockStudent,
  type BlockedStudent,
} from '../../services/account';
import { getAvatarUrls } from '../../services/avatars';
import { InstallAppButton } from '../../components/pwa/InstallAppButton';
import { enableNotifications, isIOS, isPushSupported, saveSubscription } from '../../lib/push';

interface BlockedView extends BlockedStudent {
  avatarUrl: string | null;
}

// Preview colours are fixed, so each preview looks the same whatever theme is active.
interface PreviewPalette {
  page: string;
  panel: string;
  primary: string;
  accent: string;
  line: string;
  block: string;
}

const LIGHT_PALETTE: PreviewPalette = {
  page: '#FAF9FC',
  panel: '#FFFFFF',
  primary: '#0B2545',
  accent: '#295BFF',
  line: '#C4C6CF',
  block: '#EFEDF0',
};

const DARK_PALETTE: PreviewPalette = {
  page: '#0D131F',
  panel: '#0A0F1A',
  primary: '#93CCFF',
  accent: '#38BDF8',
  line: '#314769',
  block: '#1C2538',
};

const card = 'rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest';

interface ThemeCardProps {
  mode: ThemeMode;
  label: string;
  icon: string;
  selected: boolean;
  onSelect: (mode: ThemeMode) => void;
  preview: ReactNode;
  className?: string;
}

function ThemeCard({ mode, label, icon, selected, onSelect, preview, className = '' }: ThemeCardProps) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={() => onSelect(mode)}
      className={`flex flex-col gap-3 rounded-2xl border-2 bg-light-surface-container-lowest p-3.5 text-left transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue ${
        selected
          ? 'border-electric-blue ring-2 ring-electric-blue/30'
          : 'border-light-outline-variant'
      } ${className}`}
    >
      {preview}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="material-symbols-outlined text-[18px] text-light-primary" aria-hidden="true">
            {icon}
          </span>
          <span className="font-label text-label-lg text-light-primary">{label}</span>
        </div>
        <span
          className={`material-symbols-outlined text-[18px] ${selected ? 'text-electric-blue' : 'text-light-outline'}`}
          aria-hidden="true"
        >
          {selected ? 'check_circle' : 'radio_button_unchecked'}
        </span>
      </div>
    </button>
  );
}

function PreviewFrame({ palette }: { palette: PreviewPalette }) {
  return (
    <div
      aria-hidden="true"
      className="flex h-20 w-full flex-col justify-between rounded-xl p-2.5"
      style={{ backgroundColor: palette.page, border: `1px solid ${palette.line}` }}
    >
      <div className="flex items-center justify-between">
        <span className="h-2 w-10 rounded-full" style={{ backgroundColor: palette.primary }} />
        <span className="h-3 w-3 rounded-full" style={{ backgroundColor: palette.accent }} />
      </div>
      <div className="flex flex-col gap-1.5">
        <div
          className="h-3 w-full rounded-md"
          style={{ backgroundColor: palette.panel, border: `1px solid ${palette.line}` }}
        />
        <div className="h-2.5 w-3/4 rounded-md" style={{ backgroundColor: palette.block }} />
      </div>
    </div>
  );
}

function SystemPreview() {
  return (
    <div
      aria-hidden="true"
      className="flex h-12 w-full overflow-hidden rounded-xl"
      style={{ border: `1px solid ${LIGHT_PALETTE.line}` }}
    >
      <div className="flex-1" style={{ backgroundColor: LIGHT_PALETTE.page }} />
      <div className="flex-1" style={{ backgroundColor: DARK_PALETTE.page }} />
    </div>
  );
}

const lightPreview = <PreviewFrame palette={LIGHT_PALETTE} />;
const darkPreview = <PreviewFrame palette={DARK_PALETTE} />;
const systemPreview = <SystemPreview />;

export default function SettingsPage() {
  const { session, profile, reload } = useMyProfile();

  const [optimisticTheme, setOptimisticTheme] = useState<ThemeMode | null>(null);
  const [themeError, setThemeError] = useState<string | null>(null);

  const [blocked, setBlocked] = useState<BlockedView[]>([]);
  const [isBlockedLoading, setIsBlockedLoading] = useState(true);
  const [blockedError, setBlockedError] = useState<string | null>(null);
  const [unblockTarget, setUnblockTarget] = useState<BlockedView | null>(null);
  const [isUnblocking, setIsUnblocking] = useState(false);

  const activeTheme: ThemeMode =
    optimisticTheme ?? (profile?.theme_preference as ThemeMode | undefined) ?? getStoredTheme();

  const loadBlocked = useCallback(async () => {
    try {
      const rows = await listBlockedStudents();
      const keys = rows.map((row) => row.avatarKey ?? '').filter(Boolean);
      const urls = await getAvatarUrls(keys);

      setBlocked(
        rows.map((row) => ({
          ...row,
          avatarUrl: row.avatarKey ? urls[row.avatarKey] ?? null : null,
        })),
      );
      setBlockedError(null);
    } catch (err) {
      setBlockedError(err instanceof Error ? err.message : 'We could not load your blocked accounts.');
    } finally {
      setIsBlockedLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBlocked();
  }, [loadBlocked]);

  async function chooseTheme(mode: ThemeMode) {
    setOptimisticTheme(mode);
    setThemeError(null);
    setTheme(mode);

    try {
      if (session) {
        await setThemePreference(session.user.id, mode);
        await reload();
      }
    } catch (err) {
      setThemeError(err instanceof Error ? err.message : 'We could not save your theme to your account.');
    } finally {
      setOptimisticTheme(null);
    }
  }

  async function confirmUnblock() {
    if (!unblockTarget) return;

    setIsUnblocking(true);
    setBlockedError(null);

    try {
      await unblockStudent(unblockTarget.id);
      setBlocked((current) => current.filter((item) => item.id !== unblockTarget.id));
    } catch (err) {
      setBlockedError(err instanceof Error ? err.message : 'We could not unblock this student.');
    } finally {
      setIsUnblocking(false);
      setUnblockTarget(null);
    }
  }

  const themeStatus =
    activeTheme === 'system'
      ? 'Active theme: System default (follows your device)'
      : `Active theme: ${activeTheme === 'dark' ? 'Dark Mode' : 'Light Mode'}`;

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-7 pb-8">
      {/* Page header */}
      <section className="flex flex-col gap-1.5">
        <h1 className="font-headline text-headline-lg-mobile text-light-primary">General Settings</h1>
        <p className="font-body text-body-md text-pretty text-light-on-surface-variant">
          Manage your app appearance and blocked accounts.
        </p>
      </section>

      {/* Appearance */}
      <section aria-labelledby="appearance-heading" className="flex flex-col gap-3.5">
        <div className="flex flex-col gap-1">
          <h2 id="appearance-heading" className="font-headline text-headline-sm text-light-primary">
            Appearance
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Choose how FUSTECHHub looks. Your choice follows your account.
          </p>
        </div>

        <div role="radiogroup" aria-label="Theme appearance" className="grid grid-cols-2 gap-3">
          <ThemeCard
            mode="light"
            label="Light Mode"
            icon="light_mode"
            selected={activeTheme === 'light'}
            onSelect={chooseTheme}
            preview={lightPreview}
          />
          <ThemeCard
            mode="dark"
            label="Dark Mode"
            icon="dark_mode"
            selected={activeTheme === 'dark'}
            onSelect={chooseTheme}
            preview={darkPreview}
          />
          <ThemeCard
            mode="system"
            label="System Default"
            icon="brightness_auto"
            selected={activeTheme === 'system'}
            onSelect={chooseTheme}
            preview={systemPreview}
            className="col-span-2"
          />
        </div>

        <p className="font-body text-body-sm text-light-secondary">{themeStatus}</p>
        {themeError && <p role="alert" className="font-body text-body-sm text-light-error">{themeError}</p>}
      </section>

      <hr className="border-light-outline-variant/60" />

      {/* Notifications and install */}
      <section aria-labelledby="notifications-heading" className="flex flex-col gap-3.5">
        <div className="flex flex-col gap-1">
          <h2 id="notifications-heading" className="font-headline text-headline-sm text-light-primary">
            Notifications and App
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Get a device notification when Admin or an HOD publishes an update.
          </p>
        </div>
        <NotificationControl userId={session?.user.id ?? null} />
        <div className="flex flex-col gap-1.5">
          <p className="font-body text-body-sm text-light-secondary">Add FUSTECHHub to your device to open it like an app.</p>
          <InstallAppButton />
        </div>
      </section>

      <hr className="border-light-outline-variant/60" />

      {/* Blocked accounts */}
      <section aria-labelledby="blocked-heading" className="flex flex-col gap-3.5">
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <h2 id="blocked-heading" className="font-headline text-headline-sm text-light-primary">
              Blocked Accounts
            </h2>
            <span className="rounded-full bg-light-surface-container-low px-2.5 py-0.5 font-label text-label-sm tabular-nums text-light-on-surface-variant">
              {blocked.length} blocked
            </span>
          </div>
          <p className="font-body text-body-sm text-pretty text-light-on-surface-variant">
            Manage students you&apos;ve blocked. Unblocking someone allows them to interact with you according to your privacy settings.
          </p>
        </div>

        <div className={`${card} overflow-hidden divide-y divide-light-outline-variant/60`}>
          {isBlockedLoading ? (
            <p className="p-5 text-center font-body text-body-sm text-light-on-surface-variant">Loading…</p>
          ) : blocked.length === 0 ? (
            <div className="flex flex-col items-center gap-2 p-7 text-center">
              <span className="mb-1 flex h-11 w-11 items-center justify-center rounded-full bg-light-surface-container-low text-light-outline">
                <span className="material-symbols-outlined text-[24px]" aria-hidden="true">person_off</span>
              </span>
              <h3 className="font-title text-title-md text-light-primary">No blocked accounts</h3>
              <p className="font-body text-body-sm text-pretty text-light-on-surface-variant">
                Students you block will appear here. You can unblock them whenever you want.
              </p>
            </div>
          ) : (
            blocked.map((student) => (
              <div key={student.id} className="flex items-center justify-between gap-3 p-4">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-light-outline-variant/60 bg-light-surface-container">
                    {student.avatarUrl ? (
                      <img loading="lazy" decoding="async" src={student.avatarUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <span className="font-label text-label-md text-light-on-surface-variant">
                        {student.fullName.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate font-title text-title-md text-light-primary">
                      {student.fullName}
                    </span>
                    {student.username && (
                      <span className="truncate font-body text-body-sm text-light-on-surface-variant">@{student.username}</span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setUnblockTarget(student)}
                  className="shrink-0 rounded-xl bg-sky-tint px-3.5 py-2 font-label text-label-md text-light-secondary transition-colors duration-state-change hover:bg-light-secondary-container"
                >
                  Unblock
                </button>
              </div>
            ))
          )}
        </div>

        {blockedError && <p role="alert" className="font-body text-body-sm text-light-error">{blockedError}</p>}
      </section>

      {/* Unblock confirmation */}
      {unblockTarget && (
        <div role="dialog" aria-modal="true" aria-labelledby="unblock-title" className="fixed inset-0 z-50 flex items-center justify-center bg-hero-top/70 px-5">
          <div className={`${card} flex w-full max-w-sm flex-col gap-4 p-5 shadow-2xl`}>
            <div className="flex flex-col gap-1.5">
              <h3 id="unblock-title" className="font-headline text-headline-sm text-light-primary">
                Unblock student?
              </h3>
              <p className="font-body text-body-md text-pretty text-light-on-surface-variant">
                Are you sure you want to unblock {unblockTarget.fullName}
                {unblockTarget.username ? ` (@${unblockTarget.username})` : ''}? They will be able to interact with you according to your privacy settings.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setUnblockTarget(null)}
                disabled={isUnblocking}
                className="rounded-xl bg-light-surface-container-low px-4 py-2.5 font-label text-label-lg text-light-on-surface"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmUnblock()}
                disabled={isUnblocking}
                className="rounded-xl bg-electric-blue px-4 py-2.5 font-label text-label-lg text-light-on-primary hover:bg-electric-blue-hover disabled:opacity-60"
              >
                {isUnblocking ? 'Unblocking…' : 'Unblock'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function NotificationControl({ userId }: { userId: string | null }) {
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    isPushSupported() ? Notification.permission : 'unsupported',
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Permission alone is not enough: this device must also be saved on the server to receive anything.
  const [registration, setRegistration] = useState<'checking' | 'saved' | 'failed'>('checking');

  const registerDevice = useCallback(async () => {
    if (!userId) return;
    setRegistration('checking');
    try {
      await saveSubscription(userId);
      setRegistration('saved');
    } catch {
      setRegistration('failed');
    }
  }, [userId]);

  useEffect(() => {
    if (permission === 'granted') void registerDevice();
  }, [permission, registerDevice]);

  if (permission === 'unsupported') {
    return (
      <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
        {isIOS()
          ? 'On iPhone, add FUSTECHHub to your Home Screen first, then open it from there to turn on notifications.'
          : 'Notifications are not available in this browser.'}
      </p>
    );
  }
  if (permission === 'granted') {
    if (registration === 'checking') {
      return <p role="status" className="font-body text-body-sm text-light-on-surface-variant">Checking this device…</p>;
    }
    if (registration === 'failed') {
      return (
        <div className="flex flex-col gap-2">
          <p role="alert" className="font-body text-body-sm text-light-error text-pretty">
            Notifications are allowed, but this device could not be registered. Check your connection and try again.
          </p>
          <button
            type="button"
            onClick={() => void registerDevice()}
            className="self-start rounded-full bg-electric-blue px-5 py-2.5 font-label text-label-lg text-light-on-primary hover:bg-electric-blue-hover"
          >
            Try again
          </button>
        </div>
      );
    }
    return <p className="font-body text-body-sm text-light-secondary">Notifications are on for this device.</p>;
  }
  if (permission === 'denied') {
    return (
      <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
        Notifications are blocked. Allow them in your browser or phone settings for FUSTECHHub, then reload this page.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        disabled={busy || !userId}
        onClick={async () => {
          if (!userId) return;
          setBusy(true);
          setError(null);
          try {
            await enableNotifications(userId);
          } catch (caught) {
            setError(caught instanceof Error ? caught.message : 'Notifications could not be turned on.');
          } finally {
            setPermission(Notification.permission);
            setBusy(false);
          }
        }}
        className="self-start rounded-full bg-electric-blue px-5 py-2.5 font-label text-label-lg text-light-on-primary hover:bg-electric-blue-hover disabled:opacity-60"
      >
        {busy ? 'Turning on…' : 'Turn on notifications'}
      </button>
      {error ? <p role="alert" className="font-body text-body-sm text-light-error">{error}</p> : null}
    </div>
  );
}
