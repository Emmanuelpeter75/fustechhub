import type { ReactElement, ReactNode } from 'react';

export type NavItem = {
  id: string;
  label: string;
  icon: string;
  href: string;
};

export type NavSection = {
  label: string;
  items: NavItem[];
};

export type NavLinkProps = {
  href: string;
  className: string;
  children: ReactNode;
  onClick?: () => void;
  'aria-current'?: 'page';
  'aria-label'?: string;
};

// Lets each app supply its own router link. The components themselves do not depend on a router.
export type RenderLink = (props: NavLinkProps) => ReactElement;

export const defaultRenderLink: RenderLink = ({ href, ...props }) => <a href={href} {...props} />;

type IconProps = {
  name: string;
  className?: string;
  filled?: boolean;
};

// Material Symbols icon. The font is loaded in each app's index.html.
export function Icon({ name, className = '', filled = false }: IconProps) {
  return (
    <span
      aria-hidden="true"
      className={`material-symbols-outlined ${className}`.trim()}
      style={{ fontVariationSettings: filled ? "'FILL' 1" : "'FILL' 0" }}
    >
      {name}
    </span>
  );
}