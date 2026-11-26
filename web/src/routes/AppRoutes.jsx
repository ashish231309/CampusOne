import { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';

import { PublicLayout } from '../components/layout/PublicLayout.jsx';
import {
  AdminLayout,
  AuthorityLayout,
  FacultyLayout,
  StudentLayout,
} from '../components/layout/RoleLayouts.jsx';
import { ProtectedRoute, RoleHomeRedirect } from '../components/routing/ProtectedRoute.jsx';
import { PageLoader } from '../components/ui/Spinner.jsx';
import { ROLES } from '../constants/roles.js';
import { paths } from './paths.js';

const LandingPage = lazy(() => import('../pages/LandingPage.jsx'));
const LoginPage = lazy(() => import('../pages/LoginPage.jsx'));
const RoleDashboardPage = lazy(() => import('../pages/RoleDashboardPage.jsx'));
const TimetablePage = lazy(() => import('../pages/TimetablePage.jsx'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage.jsx'));

export const AppRoutes = () => (
  <Suspense fallback={<PageLoader />}>
    <Routes>
      <Route path={paths.home} element={<LandingPage />} />

      <Route element={<PublicLayout />}>
        <Route path={paths.login} element={<LoginPage />} />
      </Route>

      {/* Generic entry points route directly to the signed-in user's role dashboard */}
      <Route path={paths.dashboard} element={<RoleHomeRedirect />} />
      <Route path="/session" element={<RoleHomeRedirect />} />

      {/* Student Dashboard Layout */}
      <Route element={<ProtectedRoute allowedRoles={[ROLES.STUDENT]} />}>
        <Route element={<StudentLayout />}>
          <Route path={paths.studentDashboard} element={<RoleDashboardPage />} />
          <Route path={paths.studentTimetable} element={<TimetablePage />} />
        </Route>
      </Route>

      {/* Faculty Dashboard Layout */}
      <Route element={<ProtectedRoute allowedRoles={[ROLES.FACULTY]} />}>
        <Route element={<FacultyLayout />}>
          <Route path={paths.facultyDashboard} element={<RoleDashboardPage />} />
          <Route path={paths.facultyTimetable} element={<TimetablePage />} />
        </Route>
      </Route>

      {/* Higher Authority Dashboard Layout (department-scoped or ALL) */}
      <Route element={<ProtectedRoute allowedRoles={[ROLES.AUTHORITY]} />}>
        <Route element={<AuthorityLayout />}>
          <Route path={paths.authorityDashboard} element={<RoleDashboardPage />} />
          <Route path={paths.authorityTimetable} element={<TimetablePage />} />
        </Route>
      </Route>

      {/* Admin Dashboard Layout */}
      <Route element={<ProtectedRoute allowedRoles={[ROLES.ADMIN]} />}>
        <Route element={<AdminLayout />}>
          <Route path={paths.adminDashboard} element={<RoleDashboardPage />} />
          <Route path={paths.adminTimetable} element={<TimetablePage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  </Suspense>
);
