import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { PageLoader } from '../ui/Spinner.jsx';
import { useAuth } from '../../context/authContext.js';
import { getDashboardPathForRole, paths } from '../../routes/paths.js';

/**
 * Protects authenticated routes and optionally restricts them to specific roles.
 * - While restoring the session via httpOnly cookie, shows the full-page loader.
 * - Unauthenticated users redirect to `/login`, keeping `from` so sign-in lands
 *   back on the requested page.
 * - Authenticated users hitting a different role's route are routed cleanly to
 *   their own role dashboard.
 */
export const ProtectedRoute = ({ allowedRoles, children }) => {
  const { isAuthenticated, isInitializing, role, sessionEndedReason } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return <PageLoader label="Verifying your CampusOne session…" />;
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to={paths.login}
        replace
        state={{ from: location, reason: sessionEndedReason }}
      />
    );
  }

  if (allowedRoles?.length && !allowedRoles.includes(role)) {
    return <Navigate to={getDashboardPathForRole(role)} replace />;
  }

  return children ?? <Outlet />;
};

/**
 * Resolves `/dashboard` (and legacy `/session`) directly to the signed-in
 * user's role-specific dashboard layout.
 */
export const RoleHomeRedirect = () => {
  const { isAuthenticated, isInitializing, dashboardPath } = useAuth();

  if (isInitializing) {
    return <PageLoader label="Opening your CampusOne workspace…" />;
  }

  if (!isAuthenticated) {
    return <Navigate to={paths.login} replace />;
  }

  return <Navigate to={dashboardPath} replace />;
};
