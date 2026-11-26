import { matchPath } from 'react-router-dom';
import { appConfig } from '../config/app.js';
import { paths } from './paths.js';

export const routeMeta = [
  { path: paths.home, label: 'Overview', title: `${appConfig.name} — ${appConfig.tagline}` },
  { path: paths.login, label: 'Sign in', title: `Sign in — ${appConfig.name}` },

  { path: paths.studentDashboard, label: 'Student Dashboard', title: `Student Dashboard — ${appConfig.name}` },
  { path: paths.studentTimetable, label: 'Weekly Timetable', title: `Timetable — ${appConfig.name}` },

  { path: paths.facultyDashboard, label: 'Faculty Dashboard', title: `Faculty Dashboard — ${appConfig.name}` },
  { path: paths.facultyTimetable, label: 'Teaching Timetable', title: `Teaching Timetable — ${appConfig.name}` },

  { path: paths.authorityDashboard, label: 'Authority Dashboard', title: `Authority Dashboard — ${appConfig.name}` },
  { path: paths.authorityTimetable, label: 'Department Timetable', title: `Department Timetable — ${appConfig.name}` },

  { path: paths.adminDashboard, label: 'Admin Dashboard', title: `Admin Dashboard — ${appConfig.name}` },
  { path: paths.adminTimetable, label: 'Master Timetable', title: `Master Timetable — ${appConfig.name}` },
];

export const matchRouteMeta = (pathname) =>
  routeMeta.find((entry) => matchPath({ path: entry.path, end: true }, pathname)) ?? {
    path: '*',
    label: 'Page not found',
    title: `Not found — ${appConfig.name}`,
  };

export const routeTitle = (pathname) => matchRouteMeta(pathname).title;
