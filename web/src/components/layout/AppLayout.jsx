import { Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';

import { Sidebar } from './Sidebar.jsx';
import { Topbar } from './Topbar.jsx';
import { PageTransition } from '../motion/PageTransition.jsx';
import { ContentLoader } from '../ui/Spinner.jsx';
import { appConfig } from '../../config/app.js';
import { matchRouteMeta } from '../../routes/routeMeta.js';

export const AppLayout = ({
  navigationGroups,
  homePath,
  roleEyebrow,
  roleCard,
  primaryAction,
  children,
}) => {
  const { pathname } = useLocation();
  const [drawerRoute, setDrawerRoute] = useState(null);
  const isNavigationOpen = drawerRoute === pathname;

  useEffect(() => {
    if (!isNavigationOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setDrawerRoute(null);
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isNavigationOpen]);

  const routePattern = matchRouteMeta(pathname).path;

  return (
    <div className="min-h-dvh bg-canvas">
      <a
        href="#main-content"
        className="focus-ring sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-field focus:border focus:border-line focus:bg-surface focus:px-4 focus:py-2 focus:text-body focus:font-semibold focus:text-ink focus:shadow-raised"
      >
        Skip to content
      </a>

      <Sidebar
        isOpen={isNavigationOpen}
        onClose={() => setDrawerRoute(null)}
        navigationGroups={navigationGroups}
        homePath={homePath}
        roleCard={roleCard}
      />

      <div className="lg:pl-[264px]">
        <Topbar
          onOpenNavigation={() => setDrawerRoute(pathname)}
          roleEyebrow={roleEyebrow}
          primaryAction={primaryAction}
        />

        <main
          id="main-content"
          className="mx-auto w-full max-w-[1360px] px-gutter py-6 sm:px-6 lg:px-gutter-lg lg:py-8"
        >
          <Suspense fallback={<ContentLoader />}>
            <PageTransition key={routePattern}>{children ?? <Outlet />}</PageTransition>
          </Suspense>
        </main>

        <footer className="mx-auto w-full max-w-[1360px] px-gutter pb-8 sm:px-6 lg:px-gutter-lg">
          <div className="flex flex-col gap-1 border-t border-line/60 pt-4 text-meta text-muted sm:flex-row sm:items-center sm:justify-between">
            <p>
              {appConfig.name} · {appConfig.tagline}
            </p>
            <p>© {appConfig.year} Ashish Kumar</p>
          </div>
        </footer>
      </div>
    </div>
  );
};
