import { Link, useLocation } from 'react-router-dom';
import { CalendarDays, Menu } from 'lucide-react';

import { UserMenu } from './UserMenu.jsx';
import { IconButton } from '../ui/Button.jsx';
import { buttonClasses } from '../ui/buttonStyles.js';
import { appConfig } from '../../config/app.js';
import { matchRouteMeta } from '../../routes/routeMeta.js';

export const Topbar = ({ onOpenNavigation, roleEyebrow, primaryAction }) => {
  const { pathname } = useLocation();
  const route = matchRouteMeta(pathname);
  const ActionIcon = primaryAction?.icon ?? CalendarDays;

  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-canvas/85 backdrop-blur-md">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <IconButton
          icon={Menu}
          label="Open navigation"
          onClick={onOpenNavigation}
          className="lg:hidden"
        />

        <div className="min-w-0 flex-1">
          <p className="eyebrow">{roleEyebrow ?? appConfig.name}</p>
          <h1 className="truncate text-subheading leading-tight font-semibold text-ink">
            {route.label ?? appConfig.name}
          </h1>
        </div>

        {primaryAction && pathname !== primaryAction.to ? (
          <>
            <Link
              to={primaryAction.to}
              aria-label={primaryAction.label}
              className={buttonClasses({
                variant: 'primary',
                size: 'sm',
                className: 'hidden sm:inline-flex',
              })}
            >
              <ActionIcon className="size-4" aria-hidden="true" />
              {primaryAction.label}
            </Link>

            <Link
              to={primaryAction.to}
              aria-label={primaryAction.label}
              className={buttonClasses({ size: 'icon', className: 'size-9 sm:hidden' })}
            >
              <ActionIcon className="size-4" aria-hidden="true" />
            </Link>
          </>
        ) : null}

        <UserMenu />
      </div>
    </header>
  );
};
