import { Icon, defaultRenderLink, type NavItem, type RenderLink } from './shared';

export type BottomNavItem = Omit<NavItem, 'href'> & {
  // Items without an href are shown as unavailable.
  href?: string;
  badge?: string;
  // Raised items sit in a circle above the bar, as the Marketplace slot does in the reference.
  raised?: boolean;
};

type BottomNavProps = {
  items: BottomNavItem[];
  activeId?: string;
  renderLink?: RenderLink;
};

export function BottomNav({ items, activeId, renderLink = defaultRenderLink }: BottomNavProps) {
  return (
    <nav
      aria-label="Main navigation"
      className="fixed inset-x-4 bottom-4 z-30 md:hidden rounded-full border border-light-outline-variant/70 bg-light-surface-container-lowest/80 px-2 py-1.5 shadow-2xl backdrop-blur-xl"
    >
      <ul className="grid grid-cols-5 items-end px-1">
        {items.map((item) => {
          const isActive = item.id === activeId;
          const itemClass = `relative flex flex-col items-center justify-end gap-0.5 py-1 font-label text-label-sm transition-colors duration-state-change ${
            isActive ? 'text-electric-blue' : 'text-light-on-surface-variant'
          }`;

          const content = (
            <>
              {item.raised ? (
                <span className="-mt-4 flex h-11 w-11 items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest shadow-md">
                  <Icon name={item.icon} className="text-[22px]" />
                </span>
              ) : (
                <Icon name={item.icon} filled={isActive} className="text-[22px]" />
              )}
              <span>{item.label}</span>
            </>
          );

          if (!item.href) {
            return (
              <li key={item.id}>
                <span aria-disabled="true" className={`${itemClass} cursor-not-allowed`}>
                  {content}
                  {item.badge ? (
                    <span className="absolute -top-5 right-1 rounded-full border border-light-outline-variant/60 bg-sky-tint px-1.5 py-0.5 font-label text-[9px] leading-none text-light-secondary shadow-sm">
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
                className: itemClass,
                'aria-current': isActive ? 'page' : undefined,
                children: content,
              })}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}