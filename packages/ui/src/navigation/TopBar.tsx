// packages/ui/src/navigation/TopBar.tsx (replace)
import { useEffect, useState } from 'react';
import { Icon, defaultRenderLink, type RenderLink } from './shared';

const iconButtonClass =
  'relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-glass-border/70 bg-glass-surface/70 text-light-on-primary transition-colors duration-state-change hover:bg-glass-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-bright';

export type HeaderNavItem = {
  id: string;
  label: string;
  // Items without an href are shown as unavailable.
  href?: string;
  badge?: string;
};

type TopBarProps = {
  homeHref: string;
  profileHref: string;
  avatarUrl?: string | null;
  hasUnreadNotifications?: boolean;
  menuExpanded?: boolean;
  onNotificationsClick?: () => void;
  onMenuClick: () => void;
  renderLink?: RenderLink;
  // Desktop-only links. Shown from the md breakpoint up. Mobile uses BottomNav instead.
  headerNavItems?: HeaderNavItem[];
  activeNavId?: string;
};

function ProfileAvatar({ src }: { src: string | null }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt=""
        decoding="async"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover"
      />
    );
  }

  return <Icon name="person" className="text-[20px]" />;
}

export function TopBar({
  homeHref,
  profileHref,
  avatarUrl,
  hasUnreadNotifications = false,
  menuExpanded = false,
  onNotificationsClick,
  onMenuClick,
  renderLink = defaultRenderLink,
  headerNavItems = [],
  activeNavId,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-glass-border/30 bg-hero-top">
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 md:px-6">
        {renderLink({
          href: homeHref,
          className:
            'flex shrink-0 items-center gap-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-bright',
          children: (
            <>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-electric-blue">
                <Icon name="hub" className="text-[18px] text-light-on-primary" />
              </span>
              <span className="font-headline text-title-md leading-none text-light-on-primary">
                FUSTECHHub
              </span>
            </>
          ),
        })}

        {headerNavItems.length > 0 && (
          <nav aria-label="Main navigation" className="hidden min-w-0 flex-1 justify-center md:flex">
            <ul className="flex items-center gap-1">
              {headerNavItems.map((item) => {
                const isActive = item.id === activeNavId;

                if (!item.href) {
                  return (
                    <li key={item.id}>
                      <span
                        aria-disabled="true"
                        className="inline-flex cursor-not-allowed items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 font-label text-label-lg text-light-on-primary/50"
                      >
                        {item.label}
                        {item.badge ? (
                          <span className="rounded-full bg-glass-surface/70 px-1.5 py-0.5 font-label text-[10px] leading-none text-light-on-primary/80">
                            {item.badge}
                          </span>
                        ) : null}
                      </span>
                    </li>
                  );
                }

                return (
                  <li key={item.id}>
                    {renderLink({
                      href: item.href,
                      className: `inline-flex items-center whitespace-nowrap rounded-lg px-3 py-1.5 font-label text-label-lg transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-bright ${
                        isActive
                          ? 'bg-glass-surface text-light-on-primary'
                          : 'text-light-on-primary/75 hover:bg-glass-surface/60 hover:text-light-on-primary'
                      }`,
                      'aria-current': isActive ? 'page' : undefined,
                      children: item.label,
                    })}
                  </li>
                );
              })}
            </ul>
          </nav>
        )}

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            aria-label="Open notifications"
            onClick={onNotificationsClick}
            className={iconButtonClass}
          >
            <Icon name="notifications" className="text-[20px]" />
            {hasUnreadNotifications ? (
              <span
                aria-hidden="true"
                className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-hero-top bg-sky-bright"
              />
            ) : null}
          </button>

          {renderLink({
            href: profileHref,
            className: `${iconButtonClass} overflow-hidden`,
            'aria-label': 'Profile',
            children: <ProfileAvatar src={avatarUrl ?? null} />,
          })}

          <button
            type="button"
            aria-label="Open menu"
            aria-controls="site-drawer"
            aria-expanded={menuExpanded}
            onClick={onMenuClick}
            className={iconButtonClass}
          >
            <Icon name="menu" className="text-[20px]" />
          </button>
        </div>
      </div>
    </header>
  );
}