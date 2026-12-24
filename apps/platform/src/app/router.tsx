// apps/platform/src/app/router.tsx (UPDATED)
// Each page is its own chunk, so students download only the pages they open.
// Layouts and guards stay eager so the navigation shell never flickers.
import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { AppLayout } from './layout/AppLayout';
import { RequireSession } from './RequireSession';
import { AccommodationLayout } from './layout/AccommodationLayout';
import { RequireAgent } from '../pages/agent/RequireAgent';
import { RequireAdmin } from '../pages/admin/RequireAdmin';
import { AdminLayout } from '../pages/admin/AdminLayout';
import { RequireHod } from '../pages/hod/RequireHod';

const HomePage = lazy(() => import('../pages/home'));
const MyProfilePage = lazy(() => import('../pages/my-profile'));
const AccommodationPage = lazy(() => import('../pages/accommodation'));
const PropertyDetailsPage = lazy(() => import('../pages/accommodation/PropertyDetailsPage'));
const AgentLayout = lazy(() => import('../pages/agent/AgentLayout'));
const AgentRegisterPage = lazy(() => import('../pages/agent/AgentRegisterPage'));
const AgentVerifyPage = lazy(() => import('../pages/agent/AgentVerifyPage'));
const AgentLoginPage = lazy(() => import('../pages/agent/AgentLoginPage'));
const AgentForgotPasswordPage = lazy(() => import('../pages/agent/AgentForgotPasswordPage'));
const AgentResetPasswordPage = lazy(() => import('../pages/agent/AgentResetPasswordPage'));
const AgentDashboardPage = lazy(() => import('../pages/agent/AgentDashboardPage'));
const AgentListingsPage = lazy(() => import('../pages/agent/AgentListingsPage'));
const AgentAddListingPage = lazy(() => import('../pages/agent/AgentAddListingPage'));
const AgentEditListingPage = lazy(() => import('../pages/agent/AgentEditListingPage'));
const AgentDeleteListingPage = lazy(() => import('../pages/agent/AgentDeleteListingPage'));
const AgentSettingsPage = lazy(() => import('../pages/agent/AgentSettingsPage'));
const UpdatesPage = lazy(() => import('../pages/updates'));
const CampusMapPage = lazy(() => import('../pages/campus-map'));
const AdminAgentsPage = lazy(() => import('../pages/admin/AdminAgentsPage'));
const PrivacyPage = lazy(() => import('../pages/legal/PrivacyPage'));
const TermsPage = lazy(() => import('../pages/legal/TermsPage'));
const ContactPage = lazy(() => import('../pages/legal/ContactPage'));
const AboutPage = lazy(() => import('../pages/about/AboutPage'));
const FaqPage = lazy(() => import('../pages/faq/FaqPage'));
const CampuslyPage = lazy(() => import('../pages/campusly'));
const SettingsPage = lazy(() => import('../pages/settings'));
const AdminLoginPage = lazy(() => import('../pages/admin/AdminLoginPage'));
const AdminOverviewPage = lazy(() => import('../pages/admin/AdminOverviewPage'));
const AdminStudentsPage = lazy(() => import('../pages/admin/AdminStudentsPage'));
const AdminUpdatesPage = lazy(() => import('../pages/admin/AdminUpdatesPage'));
const AdminAccommodationPage = lazy(() => import('../pages/admin/AdminAccommodationPage'));
const AdminHodPage = lazy(() => import('../pages/admin/AdminHodPage'));
const AdminSettingsPage = lazy(() => import('../pages/admin/AdminSettingsPage'));
const AdminCampuslyPage = lazy(() => import('../pages/admin/AdminCampuslyPage'));
const HodDashboardPage = lazy(() => import('../pages/hod/HodDashboardPage'));
const HodAcceptPage = lazy(() => import('../pages/hod/HodAcceptPage'));
const AccountSuspendedPage = lazy(() => import('../pages/account-suspended/AccountSuspendedPage'));
const SignUpPage = lazy(() => import('../pages/sign-up/SignUpPage'));
const ProfileSetupPage = lazy(() => import('../pages/profile-setup/ProfileSetupPage'));
const LoginPage = lazy(() => import('../pages/login/LoginPage'));
const ConsentPage = lazy(() => import('../pages/oauth/ConsentPage'));
const ResetPasswordPage = lazy(() => import('../pages/reset-password/ResetPasswordPage'));
const FindStudentsPage = lazy(() => import('../pages/find-students/FindStudentsPage'));
const StudentProfilePage = lazy(() => import('../pages/student-profile/StudentProfilePage'));

function PageFallback() {
  return (
    <div role="status" aria-live="polite" className="flex min-h-[40vh] items-center justify-center font-body text-body-md text-light-on-surface-variant">
      <span>Loading…</span>
    </div>
  );
}

// Wraps a lazily loaded page so it can suspend without blanking the layout around it.
const page = (node: ReactNode) => <Suspense fallback={<PageFallback />}>{node}</Suspense>;

export const router = createBrowserRouter([
  { path: '/sign-up', element: page(<SignUpPage />) },
  { path: '/profile-setup', element: page(<ProfileSetupPage />) },
  { path: '/login', element: page(<LoginPage />) },
  { path: '/oauth/consent', element: page(<ConsentPage />) },
  { path: '/reset-password', element: page(<ResetPasswordPage />) },
  { path: '/account-suspended', element: page(<AccountSuspendedPage />) },
  { path: '/admin/login', element: page(<AdminLoginPage />) },
  { path: '/agent/register', element: page(<AgentRegisterPage />) },
  { path: '/agent/verify', element: page(<AgentVerifyPage />) },
  { path: '/agent/login', element: page(<AgentLoginPage />) },
  { path: '/agent/forgot-password', element: page(<AgentForgotPasswordPage />) },
  { path: '/agent/reset-password', element: page(<AgentResetPasswordPage />) },
  {
    path: '/agent',
    element: (
      <RequireAgent>
        {page(<AgentLayout />)}
      </RequireAgent>
    ),
    children: [
      { index: true, element: page(<AgentDashboardPage />) },
      { path: 'listings', element: page(<AgentListingsPage />) },
      { path: 'listings/new', element: page(<AgentAddListingPage />) },
      { path: 'listings/:listingId/edit', element: page(<AgentEditListingPage />) },
      { path: 'listings/:listingId/delete', element: page(<AgentDeleteListingPage />) },
      { path: 'settings', element: page(<AgentSettingsPage />) },
    ],
  },
  {
    // Open to everyone, signed in or not. Only approved listings are ever returned.
    element: <AccommodationLayout />,
    children: [
      { path: '/accommodation', element: page(<AccommodationPage />) },
      { path: '/accommodation/:propertyId', element: page(<PropertyDetailsPage />) },
      { path: '/privacy', element: page(<PrivacyPage />) },
      { path: '/terms', element: page(<TermsPage />) },
      { path: '/contact', element: page(<ContactPage />) },
      { path: '/about', element: page(<AboutPage />) },
      { path: '/faq', element: page(<FaqPage />) },
    ],
  },
  {
    path: '/admin',
    element: (
      <RequireAdmin>
        <AdminLayout />
      </RequireAdmin>
    ),
    children: [
      { index: true, element: page(<AdminOverviewPage />) },
      { path: 'students', element: page(<AdminStudentsPage />) },
      { path: 'updates', element: page(<AdminUpdatesPage />) },
      { path: 'campusly', element: page(<AdminCampuslyPage />) },
      { path: 'accommodation', element: page(<AdminAccommodationPage />) },
      { path: 'hod', element: page(<AdminHodPage />) },
      { path: 'agents', element: page(<AdminAgentsPage />) },
      { path: 'settings', element: page(<AdminSettingsPage />) },
    ],
  },
  {
    // Every page inside the app layout is for signed-in students only.
    element: (
      <RequireSession>
        <AppLayout />
      </RequireSession>
    ),
    children: [
      { path: '/', element: page(<HomePage />) },
      {
        path: '/my-profile',
        element: page(<MyProfilePage />),
      },
      {
        path: '/students',
        element: page(<FindStudentsPage />),
      },
      {
        path: '/students/:studentId',
        element: page(<StudentProfilePage />),
      },
      { path: '/updates', element: page(<UpdatesPage />) },
      { path: '/campus-map', element: page(<CampusMapPage />) },
      { path: '/campusly', element: page(<CampuslyPage />) },
      {
        path: '/settings',
        element: page(<SettingsPage />),
      },
      {
        path: '/hod',
        element: (
          <RequireHod>
            {page(<HodDashboardPage />)}
          </RequireHod>
        ),
      },
      {
        path: '/hod/accept',
        element: page(<HodAcceptPage />),
      },
    ],
  },
]);