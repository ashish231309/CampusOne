import { BrowserRouter } from 'react-router-dom';

import { AppRoutes } from './routes/AppRoutes.jsx';
import { AuthProvider } from './context/AuthProvider.jsx';
import { ToastProvider } from './context/ToastProvider.jsx';
import { ScrollToTop } from './components/routing/ScrollToTop.jsx';
import { RouteErrorBoundary } from './components/routing/AppErrorBoundary.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <RouteErrorBoundary>
        <ToastProvider>
          <AuthProvider>
            <ScrollToTop />
            <AppRoutes />
          </AuthProvider>
        </ToastProvider>
      </RouteErrorBoundary>
    </BrowserRouter>
  );
}
