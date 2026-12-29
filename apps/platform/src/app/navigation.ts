// apps/platform/src/app/navigation.ts (replace)
import type { BottomNavItem, FooterLink, HeaderNavItem, NavSection } from '@fustechhub/ui';

// Campusly AI is a page inside this app, so it shares the student's sign-in and theme.
export const CAMPUSLY_AI_URL = '/campusly';

export const bottomNavItems: BottomNavItem[] = [
  { id: 'home', label: 'Home', icon: 'home', href: '/' },
  { id: 'find', label: 'Find', icon: 'person_search', href: '/students' },
  { id: 'marketplace', label: 'Market', icon: 'storefront', href: 'https://market.fustechhub.com.ng', raised: true },
  { id: 'campusly', label: 'Campusly', icon: 'auto_awesome', href: CAMPUSLY_AI_URL },
  { id: 'accommodation', label: 'Lodges', icon: 'apartment', href: '/accommodation' },
];

// Desktop header destinations. Same routes as the bottom nav, with full labels.
export const headerNavItems: HeaderNavItem[] = [
  { id: 'home', label: 'Home', href: '/' },
  { id: 'find', label: 'Find', href: '/students' },
  { id: 'marketplace', label: 'Marketplace', href: 'https://market.fustechhub.com.ng' },
  { id: 'campusly', label: 'Campusly AI', href: CAMPUSLY_AI_URL },
  { id: 'accommodation', label: 'Accommodation', href: '/accommodation' },
];

// HOD Management appears in the sidebar only for active HODs.
export function getDrawerSections(isHod: boolean): NavSection[] {
  if (!isHod) return drawerSections;
  return drawerSections.map((section) =>
    section.label === 'Explore'
      ? { ...section, items: [...section.items, { id: 'hod', label: 'HOD Management', icon: 'school', href: '/hod' }] }
      : section,
  );
}

const drawerSections: NavSection[] = [
  {
    label: 'Explore',
    items: [
      { id: 'campus-map', label: 'Campus Map', icon: 'map', href: '/campus-map' },
      { id: 'updates', label: 'Updates', icon: 'campaign', href: '/updates' },
    ],
  },
  {
    label: 'Account',
    items: [
      { id: 'my-profile', label: 'My Profile', icon: 'person', href: '/my-profile' },
      { id: 'settings', label: 'Settings', icon: 'settings', href: '/settings' },
    ],
  },
];

export const footerLinks: FooterLink[] = [
  { label: 'About', href: '/about' },
  { label: 'FAQ', href: '/faq' },
  { label: 'Contact', href: '/contact' },
  { label: 'Privacy', href: '/privacy' },
  { label: 'Terms', href: '/terms' },
];

export function getActiveBottomNavId(pathname: string): string | undefined {
  if (pathname === '/') return 'home';
  if (pathname.startsWith('/students')) return 'find';
  if (pathname.startsWith('/accommodation')) return 'accommodation';
  if (pathname.startsWith('/campusly')) return 'campusly';
  return undefined;
}