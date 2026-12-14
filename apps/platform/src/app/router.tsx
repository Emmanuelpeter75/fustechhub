// apps/platform/src/app/router.tsx (replace)
import { createBrowserRouter } from 'react-router-dom';
import { AppLayout } from './layout/AppLayout';
import { RequireSession } from './RequireSession';
import HomePage from '../pages/home';
import MyProfilePage from '../pages/my-profile';
import AccommodationPage from '../pages/accommodation';
import PropertyDetailsPage from '../pages/accommodation/PropertyDetailsPage';
import { AccommodationLayout } from './layout/AccommodationLayout';
import { RequireAgent } from '../pages/agent/RequireAgent';
import AgentLayout from '../pages/agent/AgentLayout';
import AgentRegisterPage from '../pages/agent/AgentRegisterPage';
import AgentVerifyPage from '../pages/agent/AgentVerifyPage';
import AgentLoginPage from '../pages/agent/AgentLoginPage';
import AgentForgotPasswordPage from '../pages/agent/AgentForgotPasswordPage';
import AgentResetPasswordPage from '../pages/agent/AgentResetPasswordPage';
import AgentDashboardPage from '../pages/agent/AgentDashboardPage';
import AgentListingsPage from '../pages/agent/AgentListingsPage';
import AgentAddListingPage from '../pages/agent/AgentAddListingPage';
import AgentEditListingPage from '../pages/agent/AgentEditListingPage';
import AgentDeleteListingPage from '../pages/agent/AgentDeleteListingPage';
import AgentSettingsPage from '../pages/agent/AgentSettingsPage';
import UpdatesPage from '../pages/updates';
import CampusMapPage from '../pages/campus-map';
import AdminAgentsPage from '../pages/admin/AdminAgentsPage';
import PrivacyPage from '../pages/legal/PrivacyPage';
import TermsPage from '../pages/legal/TermsPage';
import ContactPage from '../pages/legal/ContactPage';
import CampuslyPage from '../pages/campusly';
import SettingsPage from '../pages/settings';
import { RequireAdmin } from '../pages/admin/RequireAdmin';
import { AdminLayout } from '../pages/admin/AdminLayout';
import AdminLoginPage from '../pages/admin/AdminLoginPage';
import AdminOverviewPage from '../pages/admin/AdminOverviewPage';
import AdminStudentsPage from '../pages/admin/AdminStudentsPage';
import AdminUpdatesPage from '../pages/admin/AdminUpdatesPage';
import AdminAccommodationPage from '../pages/admin/AdminAccommodationPage';
import AdminHodPage from '../pages/admin/AdminHodPage';
import AdminSettingsPage from '../pages/admin/AdminSettingsPage';
import AdminCampuslyPage from '../pages/admin/AdminCampuslyPage';
import { RequireHod } from '../pages/hod/RequireHod';
import HodDashboardPage from '../pages/hod/HodDashboardPage';
import HodAcceptPage from '../pages/hod/HodAcceptPage';
import AccountSuspendedPage from '../pages/account-suspended/AccountSuspendedPage';
import SignUpPage from '../pages/sign-up/SignUpPage';
import ProfileSetupPage from '../pages/profile-setup/ProfileSetupPage';
import LoginPage from '../pages/login/LoginPage';
import ResetPasswordPage from '../pages/reset-password/ResetPasswordPage';
import FindStudentsPage from '../pages/find-students/FindStudentsPage';
import StudentProfilePage from '../pages/student-profile/StudentProfilePage';

export const router = createBrowserRouter([
  { path: '/sign-up', element: <SignUpPage /> },
  { path: '/profile-setup', element: <ProfileSetupPage /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  { path: '/account-suspended', element: <AccountSuspendedPage /> },
  { path: '/admin/login', element: <AdminLoginPage /> },
  { path: '/agent/register', element: <AgentRegisterPage /> },
  { path: '/agent/verify', element: <AgentVerifyPage /> },
  { path: '/agent/login', element: <AgentLoginPage /> },
  { path: '/agent/forgot-password', element: <AgentForgotPasswordPage /> },
  { path: '/agent/reset-password', element: <AgentResetPasswordPage /> },
  {
    path: '/agent',
    element: (
      <RequireAgent>
        <AgentLayout />
      </RequireAgent>
    ),
    children: [
      { index: true, element: <AgentDashboardPage /> },
      { path: 'listings', element: <AgentListingsPage /> },
      { path: 'listings/new', element: <AgentAddListingPage /> },
      { path: 'listings/:listingId/edit', element: <AgentEditListingPage /> },
      { path: 'listings/:listingId/delete', element: <AgentDeleteListingPage /> },
      { path: 'settings', element: <AgentSettingsPage /> },
    ],
  },
  {
    // Open to everyone, signed in or not. Only approved listings are ever returned.
    element: <AccommodationLayout />,
    children: [
      { path: '/accommodation', element: <AccommodationPage /> },
      { path: '/accommodation/:propertyId', element: <PropertyDetailsPage /> },
      { path: '/privacy', element: <PrivacyPage /> },
      { path: '/terms', element: <TermsPage /> },
      { path: '/contact', element: <ContactPage /> },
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
      { index: true, element: <AdminOverviewPage /> },
      { path: 'students', element: <AdminStudentsPage /> },
      { path: 'updates', element: <AdminUpdatesPage /> },
      { path: 'campusly', element: <AdminCampuslyPage /> },
      { path: 'accommodation', element: <AdminAccommodationPage /> },
      { path: 'hod', element: <AdminHodPage /> },
      { path: 'agents', element: <AdminAgentsPage /> },
      { path: 'settings', element: <AdminSettingsPage /> },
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
      { path: '/', element: <HomePage /> },
      {
        path: '/my-profile',
        element: <MyProfilePage />,
      },
      {
        path: '/students',
        element: <FindStudentsPage />,
      },
      {
        path: '/students/:studentId',
        element: <StudentProfilePage />,
      },
      { path: '/updates', element: <UpdatesPage /> },
      { path: '/campus-map', element: <CampusMapPage /> },
      { path: '/campusly', element: <CampuslyPage /> },
      {
        path: '/settings',
        element: <SettingsPage />,
      },
      {
        path: '/hod',
        element: (
          <RequireHod>
            <HodDashboardPage />
          </RequireHod>
        ),
      },
      {
        path: '/hod/accept',
        element: <HodAcceptPage />,
      },
    ],
  },
]);