import { matchPath } from 'react-router-dom';
import { appConfig } from '../config/app.js';
import { paths } from './paths.js';

export const routeMeta = [
  { path: paths.home, label: 'Overview', title: `${appConfig.name} — ${appConfig.tagline}` },
  { path: paths.login, label: 'Sign in', title: `Sign in — ${appConfig.name}` },
  { path: paths.session, label: 'Session', title: `Account Session — ${appConfig.name}` },
];

export const matchRouteMeta = (pathname) =>
  routeMeta.find((entry) => matchPath({ path: entry.path, end: true }, pathname)) ?? {
    path: '*',
    label: 'Page not found',
    title: `Not found — ${appConfig.name}`,
  };

export const routeTitle = (pathname) => matchRouteMeta(pathname).title;
