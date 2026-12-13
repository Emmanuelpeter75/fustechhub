import { useEffect, useRef } from 'react';
import { Icon, defaultRenderLink, type NavSection, type RenderLink } from './shared';

type NavDrawerProps = {
  isOpen: boolean;
  onClose: () => void;
  homeHref: string;
  sections: NavSection[];
  activeHref?: string;
  renderLink?: RenderLink;
};

export function NavDrawer({
  isOpen,
  onClose,
  homeHref,
  sections,
  activeHref,
  renderLink = defaultRenderLink,
}: NavDrawerProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // While open: lock page scroll, close on Escape, move focus into the drawer,
  // and return focus to the menu button when it closes.
  useEffect(() => {
    if (!isOpen) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onCloseRef.current();
      }
    }
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [isOpen]);

  return (
    <div
      className={`fixed inset-0 z-50 flex bg-hero-top/60 backdrop-blur-sm transition-[opacity,visibility] ${
        isOpen ? 'visible opacity-100 duration-surface-enter' : 'invisible opacity-0 duration-surface-exit'
      }`}
    >
      <aside
        id="site-drawer"
        aria-label="Site menu"
        className={`flex h-full w-[82%] max-w-[308px] flex-col justify-between rounded-r-2xl border-r border-light-outline-variant bg-light-surface-container-lowest shadow-2xl transition-transform ${
          isOpen
            ? 'translate-x-0 duration-surface-enter ease-surface-enter'
            : '-translate-x-full duration-surface-exit ease-surface-exit'
        }`}
      >
        <div className="flex flex-col">
          <div className="flex items-center justify-between gap-3 px-5 py-4">
            {renderLink({
              href: homeHref,
              className: 'flex items-center gap-2.5 rounded-sm',
              children: (
                <>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-electric-blue">
                    <Icon name="hub" className="text-[18px] text-light-on-primary" />
                  </span>
                  <span className="font-headline text-title-md text-light-primary">FUSTECHHub</span>
                </>
              ),
            })}

            <button
              ref={closeButtonRef}
              type="button"
              aria-label="Close menu"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-light-surface-container-low text-light-on-surface-variant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue"
            >
              <Icon name="close" className="text-[18px]" />
            </button>
          </div>

          {sections.map((section) => (
            <div key={section.label}>
              <hr className="border-light-outline-variant/60" />
              <nav aria-label={section.label} className="px-3 py-4" onClick={onClose}>
                <ul className="flex flex-col gap-1">
                  {section.items.map((item) => {
                    const isActive = item.href === activeHref;
                    return (
                      <li key={item.id}>
                        {renderLink({
                          href: item.href,
                          'aria-current': isActive ? 'page' : undefined,
                          className: `flex items-center gap-3 rounded-xl px-3.5 py-2.5 font-label text-label-lg transition-colors duration-state-change ${
                            isActive
                              ? 'bg-sky-tint text-electric-blue'
                              : 'text-light-on-surface hover:bg-light-surface-container-low'
                          }`,
                          children: (
                            <>
                              <Icon name={item.icon} className="text-[20px]" />
                              <span>{item.label}</span>
                            </>
                          ),
                        })}
                      </li>
                    );
                  })}
                </ul>
              </nav>
            </div>
          ))}
        </div>
      </aside>

      <button
        type="button"
        aria-label="Close menu"
        tabIndex={-1}
        onClick={onClose}
        className="flex-1 cursor-default"
      />
    </div>
  );
}