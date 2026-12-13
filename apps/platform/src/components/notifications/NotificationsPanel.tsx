// apps/platform/src/components/notifications/NotificationsPanel.tsx (replace)
import { useEffect } from 'react';
import { Link } from 'react-router-dom';

export interface NotificationItem {
  id: string;
  icon: string;
  title: string;
  description: string;
  time: string;
  href: string;
  unread: boolean;
}

interface NotificationsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  // Empty until a notifications source exists. Nothing is shown as sample data.
  notifications?: NotificationItem[];
  onClearAll?: () => void;
}

export function NotificationsPanel({ isOpen, onClose, notifications = [], onClearAll }: NotificationsPanelProps) {
  useEffect(() => {
    if (!isOpen) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 z-40 bg-hero-top/60" onClick={onClose} aria-hidden="true" />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="notif-title"
        className="fixed inset-x-4 top-14 z-50 mx-auto flex max-h-[80vh] w-auto max-w-md flex-col overflow-hidden rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 border-b border-light-outline-variant/60 px-4 py-3">
          <h2 id="notif-title" className="font-headline text-title-md text-light-primary">
            Notifications
          </h2>
          <div className="flex items-center gap-2">
            {onClearAll && notifications.length > 0 ? (
              <button
                type="button"
                onClick={onClearAll}
                className="rounded-full px-3 py-1.5 font-label text-label-md text-electric-blue hover:bg-sky-tint"
              >
                Clear all
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-light-surface-container-low text-light-on-surface-variant hover:bg-light-surface-container"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
            </button>
          </div>
        </div>

        {notifications.length === 0 ? (
          <div className="flex flex-col items-center gap-2 p-8 text-center">
            <span className="material-symbols-outlined text-[28px] text-light-outline" aria-hidden="true">
              notifications_off
            </span>
            <p className="font-headline text-title-md text-light-primary">No notifications yet</p>
            <p className="text-pretty font-body text-body-sm text-light-on-surface-variant">
              Updates for you will appear here.
            </p>
          </div>
        ) : (
          <div className="flex-1 divide-y divide-light-outline-variant/50 overflow-y-auto">
            {notifications.map((item) => (
              <Link
                key={item.id}
                to={item.href}
                onClick={onClose}
                className="flex items-start gap-3 p-4 transition-colors duration-state-change hover:bg-light-surface-container-low"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-tint text-light-secondary">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{item.icon}</span>
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-label text-label-md text-light-primary">{item.title}</span>
                    {item.unread && <span className="h-2 w-2 shrink-0 rounded-full bg-electric-blue" />}
                  </div>
                  <p className="text-pretty font-body text-body-sm text-light-on-surface-variant">{item.description}</p>
                  <span className="font-label text-label-sm text-light-on-surface-variant">{item.time}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </>
  );
}