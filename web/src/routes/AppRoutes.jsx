import { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';

import { PublicLayout } from '../components/layout/PublicLayout.jsx';
import { PageLoader } from '../components/ui/Spinner.jsx';
import { paths } from './paths.js';

const LandingPage = lazy(() => import('../pages/LandingPage.jsx'));
const LoginPage = lazy(() => import('../pages/LoginPage.jsx'));
const SessionPage = lazy(() => import('../pages/SessionPage.jsx'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage.jsx'));

export const AppRoutes = () => (
  <Suspense fallback={<PageLoader />}>
    <Routes>
      <Route path={paths.home} element={<LandingPage />} />

      <Route element={<PublicLayout />}>
        <Route path={paths.login} element={<LoginPage />} />
      </Route>

      <Route path={paths.session} element={<SessionPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  </Suspense>
);
