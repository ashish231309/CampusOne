import { BrowserRouter } from 'react-router-dom';

import { AppRoutes } from './routes/AppRoutes.jsx';
import { AuthProvider } from './context/AuthProvider.jsx';
import { SocketProvider } from './context/SocketContext.jsx';
import { ToastProvider } from './context/ToastProvider.jsx';
import { ScrollToTop } from './components/routing/ScrollToTop.jsx';
import { RouteErrorBoundary } from './components/routing/AppErrorBoundary.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <RouteErrorBoundary>
        <ToastProvider>
          <AuthProvider>
            <SocketProvider>
              <ScrollToTop />
              <AppRoutes />
            </SocketProvider>
          </AuthProvider>
        </ToastProvider>
      </RouteErrorBoundary>
    </BrowserRouter>
  );
}
