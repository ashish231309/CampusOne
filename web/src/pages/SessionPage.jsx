import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { LogOut, RefreshCw, ShieldCheck } from 'lucide-react';

import { Logo } from '../components/branding/Logo.jsx';
import { Avatar } from '../components/ui/Avatar.jsx';
import { Badge, StatusPill } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardBody, CardFooter, CardHeader } from '../components/ui/Card.jsx';
import { PageLoader } from '../components/ui/Spinner.jsx';
import { appConfig } from '../config/app.js';
import { useAuth } from '../context/authContext.js';
import { useToast } from '../context/toastContext.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { paths } from '../routes/paths.js';
import { errorMessage } from '../utils/apiErrors.js';

export default function SessionPage() {
  useDocumentTitle();
  const { user, isAuthenticated, isInitializing, refresh, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  if (isInitializing) {
    return <PageLoader label="Verifying your CampusOne session…" />;
  }

  if (!isAuthenticated) {
    return <Navigate to={paths.login} replace />;
  }

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refresh();
      toast.success('Access token refreshed and refresh cookie rotated.', 'Session refreshed');
    } catch (error) {
      toast.error(errorMessage(error), 'Refresh failed');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await logout();
      toast.info('You have been signed out safely.', 'Signed out');
      navigate(paths.login, { replace: true });
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="border-b border-line/70 bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-[1040px] items-center justify-between gap-3 px-gutter sm:px-6">
          <Link to={paths.home} className="focus-ring rounded">
            <Logo tagline size="sm" />
          </Link>

          <Button
            variant="secondary"
            size="sm"
            icon={LogOut}
            isLoading={isSigningOut}
            onClick={handleSignOut}
          >
            Sign out
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1040px] px-gutter py-10 sm:px-6">
        <div className="mb-6">
          <p className="eyebrow">Stage 1 · Authenticated Session</p>
          <h1 className="mt-1.5 text-title font-semibold text-ink">Welcome, {user.name}</h1>
          <p className="mt-2 max-w-2xl text-label leading-relaxed text-muted">
            Your JWT access token and rotating httpOnly refresh cookie are active. Role-based
            dashboard workspaces and campus modules will connect directly to this session in Stage
            2.
          </p>
        </div>

        <Card>
          <CardHeader
            eyebrow="Active identity"
            title="Account & RBAC Claims"
            description="Loaded directly from PostgreSQL via GET /api/auth/me and POST /api/auth/refresh."
            icon={ShieldCheck}
            action={<StatusPill status={user.status === 'active' ? 'active' : 'danger'} />}
          />

          <CardBody>
            <div className="flex flex-wrap items-center gap-4 pb-5 border-b border-line/60">
              <Avatar name={user.name} size="lg" />
              <div className="min-w-0">
                <p className="text-heading font-semibold text-ink">{user.name}</p>
                <p className="text-label text-muted">{user.email}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Badge tone="beige">{user.role}</Badge>
                  {user.department_scope ? (
                    <Badge tone="info">Scope: {user.department_scope}</Badge>
                  ) : null}
                </div>
              </div>
            </div>

            <dl className="mt-5 grid gap-4 sm:grid-cols-3">
              <div className="rounded-card border border-line/60 bg-surface-muted p-4">
                <dt className="eyebrow">User ID</dt>
                <dd className="mt-1.5 truncate font-mono text-meta text-ink">{user.id}</dd>
              </div>
              <div className="rounded-card border border-line/60 bg-surface-muted p-4">
                <dt className="eyebrow">Assigned role</dt>
                <dd className="mt-1.5 text-body font-semibold text-ink capitalize">{user.role}</dd>
              </div>
              <div className="rounded-card border border-line/60 bg-surface-muted p-4">
                <dt className="eyebrow">Department scope</dt>
                <dd className="mt-1.5 text-body font-semibold text-ink">
                  {user.department_scope ?? 'Role-scoped'}
                </dd>
              </div>
            </dl>
          </CardBody>

          <CardFooter className="justify-between">
            <p className="text-meta text-muted">
              {appConfig.name} · {appConfig.tagline}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                icon={RefreshCw}
                isLoading={isRefreshing}
                onClick={handleRefresh}
              >
                Rotate refresh token
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={LogOut}
                isLoading={isSigningOut}
                onClick={handleSignOut}
              >
                Sign out
              </Button>
            </div>
          </CardFooter>
        </Card>
      </main>
    </div>
  );
}
