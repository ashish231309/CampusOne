import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Compass } from 'lucide-react';

import { Logo } from '../components/branding/Logo.jsx';
import { buttonClasses } from '../components/ui/buttonStyles.js';
import { paths } from '../routes/paths.js';
import { useAuth } from '../context/authContext.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { cx } from '../utils/cx.js';

export default function NotFoundPage({ variant = 'standalone' }) {
  useDocumentTitle();
  const { isAuthenticated, dashboardPath } = useAuth();

  const entrance =
    variant === 'app'
      ? {}
      : {
          initial: { opacity: 0, y: 14 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] },
        };

  return (
    <div
      className={cx(
        'grid place-items-center px-gutter',
        variant === 'app' ? 'py-10' : 'min-h-dvh bg-canvas',
      )}
    >
      <motion.div
        {...entrance}
        className="w-full max-w-md rounded-panel border border-line/70 bg-surface p-8 text-center shadow-card"
      >
        <div className="flex justify-center">
          <Logo withWordmark={false} size="lg" />
        </div>

        <p className="mt-6 eyebrow">Error 404</p>
        <h1 className="mt-2 text-title font-semibold text-ink">This page is not on CampusOne</h1>
        <p className="mt-2.5 text-label leading-relaxed text-muted">
          The page you were looking for has moved or does not exist. Head back to sign in or return
          to the overview.
        </p>

        <div className="mt-7 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link to={isAuthenticated ? dashboardPath : paths.login} className={buttonClasses({})}>
            {isAuthenticated ? 'Go to dashboard' : 'Sign in'}
          </Link>
          <Link to={paths.home} className={buttonClasses({ variant: 'secondary' })}>
            Back to home
          </Link>
        </div>

        <p className="mt-6 inline-flex items-center gap-1.5 text-meta text-muted">
          <Compass className="size-3.5" aria-hidden="true" />
          CampusOne support can help if this keeps happening.
        </p>
      </motion.div>
    </div>
  );
}
