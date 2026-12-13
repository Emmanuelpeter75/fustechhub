import { defaultRenderLink, type RenderLink } from './shared';

export type FooterLink = {
  label: string;
  href: string;
};

type SiteFooterProps = {
  links: FooterLink[];
  className?: string;
  renderLink?: RenderLink;
};

export function SiteFooter({ links, className = '', renderLink = defaultRenderLink }: SiteFooterProps) {
  return (
    <footer
      className={`border-t border-light-outline-variant/60 bg-light-surface-container-low px-4 py-4 ${className}`.trim()}
    >
      <ul className="flex flex-wrap items-center gap-x-4 gap-y-1">
        {links.map((link) => (
          <li key={link.label}>
            {renderLink({
              href: link.href,
              className: 'font-label text-label-sm text-light-secondary hover:underline',
              children: link.label,
            })}
          </li>
        ))}
      </ul>
      <p className="mt-2 font-body text-label-sm text-light-on-surface-variant">
        FUSTECHHub is an independent student platform and is not officially affiliated with FUSTECH or LASU.
      </p>
    </footer>
  );
}