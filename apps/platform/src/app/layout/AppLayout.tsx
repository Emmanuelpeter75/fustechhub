// apps/platform/src/app/layout/AppLayout.tsx (replace)
import { useCallback, useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BottomNav, NavDrawer, SiteFooter, TopBar, type RenderLink } from '@fustechhub/ui';
import { NotificationsPanel, type NotificationItem } from '../../components/notifications/NotificationsPanel';
import { AppPrompts } from '../../components/pwa/AppPrompts';
import { useHodAccess } from '../../hooks/useHodAccess';
import { useMyProfile } from '../../hooks/useMyProfile';
import { useUpdateNotifications } from '../../hooks/useUpdateNotifications';
import { timeAgo } from '../../lib/ui';
import { signOutIfSuspended } from '../../services/accountStatus';
import { setTheme, type ThemeMode } from '../../lib/theme';
import {
  bottomNavItems,
  getDrawerSections,
  footerLinks,
  getActiveBottomNavId,
  headerNavItems,
} from '../navigation';

// Pages in this app use React Router. Absolute web addresses (such as Campusly AI) use a normal link.
const renderAppLink: RenderLink = ({ href, ...props }) =>
  /^https?:\/\//.test(href) ? <a href={href} {...props} /> : <Link to={href} {...props} />;

export function AppLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { isHod } = useHodAccess();
  const { session, profile, avatarUrl } = useMyProfile();
  const userId = session?.user.id ?? null;

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const closeMenu = useCallback(() => setIsMenuOpen(false), []);
  const { items: recentUpdates, unreadCount, isUnread, markSeen, clearAll } = useUpdateNotifications(userId);
  const closeNotifications = useCallback(() => {
    setIsNotificationsOpen(false);
    markSeen();
  }, [markSeen]);

  const notifications: NotificationItem[] = recentUpdates.map((item) => ({
    id: item.id,
    icon: 'campaign',
    title: item.title,
    description: `Posted by ${item.publisher_name}${item.publisher_department ? `, ${item.publisher_department}` : ''}`,
    time: timeAgo(item.created_at),
    href: `/updates?open=${item.id}`,
    unread: isUnread(item),
  }));

  // Apply the theme saved on the student's account whenever their profile loads.
  useEffect(() => {
    if (profile) {
      setTheme(profile.theme_preference as ThemeMode);
    }
  }, [profile]);

  // A student suspended while signed in is signed out and sent to the Account Suspended page.
  useEffect(() => {
    if (!userId) return;
    let current = true;
    const check = () => {
      void signOutIfSuspended().then((suspended) => {
        if (suspended && current) navigate('/account-suspended', { replace: true });
      });
    };
    check();
    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      current = false;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [userId, pathname, navigate]);

  const activeNavId = getActiveBottomNavId(pathname);
  const isChat = pathname.startsWith('/campusly');

  return (
    <div className="flex min-h-screen flex-col bg-light-surface text-light-on-surface">
      <TopBar
        homeHref="/"
        profileHref={userId ? '/my-profile' : '/login'}
        avatarUrl={userId ? avatarUrl : null}
        menuExpanded={isMenuOpen}
        hasUnreadNotifications={unreadCount > 0}
        onNotificationsClick={() => setIsNotificationsOpen(true)}
        onMenuClick={() => setIsMenuOpen(true)}
        renderLink={renderAppLink}
        headerNavItems={headerNavItems}
        activeNavId={activeNavId}
      />

      {/* Campusly AI is a full-height chat: no footer and no bottom navigation bar. */}
      <main className={isChat ? 'flex flex-1 flex-col px-4 pt-4' : 'flex-1 px-4 py-5'}>
        <Outlet />
      </main>

      {/* Bottom padding keeps the footer text clear of the floating nav bar on mobile only. */}
      {isChat ? null : <SiteFooter links={footerLinks} className="pb-28 md:pb-10" renderLink={renderAppLink} />}

      <AppPrompts />

      <NotificationsPanel isOpen={isNotificationsOpen} onClose={closeNotifications} notifications={notifications} onClearAll={clearAll} />

      <NavDrawer
        isOpen={isMenuOpen}
        onClose={closeMenu}
        homeHref="/"
        sections={getDrawerSections(isHod)}
        activeHref={pathname}
        renderLink={renderAppLink}
      />

      {isChat ? null : <BottomNav items={bottomNavItems} activeId={activeNavId} renderLink={renderAppLink} />}
    </div>
  );
}