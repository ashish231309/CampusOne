import { CalendarDays, LayoutDashboard } from 'lucide-react';

import { ROLES } from '../constants/roles.js';
import { paths } from '../routes/paths.js';

/**
 * Role-specific sidebar navigation groups.
 * Stage 2 exposes each role's Overview and the end-to-end Timetable screen.
 * Additional modules will attach cleanly into these groups in later stages.
 */
export const roleNavigation = {
  [ROLES.STUDENT]: [
    {
      label: 'Student Portal',
      items: [
        { to: paths.studentDashboard, label: 'Overview', icon: LayoutDashboard, match: 'exact' },
        { to: paths.studentTimetable, label: 'Weekly timetable', icon: CalendarDays, match: 'exact' },
      ],
    },
  ],

  [ROLES.FACULTY]: [
    {
      label: 'Faculty Desk',
      items: [
        { to: paths.facultyDashboard, label: 'Overview', icon: LayoutDashboard, match: 'exact' },
        {
          to: paths.facultyTimetable,
          label: 'Teaching timetable',
          icon: CalendarDays,
          match: 'exact',
        },
      ],
    },
  ],

  [ROLES.AUTHORITY]: [
    {
      label: 'Academic Administration',
      items: [
        { to: paths.authorityDashboard, label: 'Overview', icon: LayoutDashboard, match: 'exact' },
        {
          to: paths.authorityTimetable,
          label: 'Timetable manager',
          icon: CalendarDays,
          match: 'exact',
        },
      ],
    },
  ],

  [ROLES.ADMIN]: [
    {
      label: 'System Administration',
      items: [
        { to: paths.adminDashboard, label: 'Overview', icon: LayoutDashboard, match: 'exact' },
        {
          to: paths.adminTimetable,
          label: 'Master timetable',
          icon: CalendarDays,
          match: 'exact',
        },
      ],
    },
  ],
};

export const isNavigationItemActive = (item, pathname) => {
  if (item.match === 'exact') return pathname === item.to;
  if (item.except?.includes(pathname)) return false;
  return pathname === item.to || pathname.startsWith(`${item.to}/`);
};
