import { CalendarDays, Layers, LayoutDashboard, Shield, Users } from 'lucide-react';

import { ROLES } from '../constants/roles.js';
import { paths } from '../routes/paths.js';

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
        { to: paths.facultyStudents, label: 'Assigned students', icon: Users, match: 'exact' },
      ],
    },
  ],

  [ROLES.AUTHORITY]: [
    {
      label: 'Academic Administration',
      items: [
        { to: paths.authorityDashboard, label: 'Overview', icon: LayoutDashboard, match: 'exact' },
        { to: paths.authorityStudents, label: 'Students', icon: Users, match: 'exact' },
        { to: paths.authorityClasses, label: 'Classes & branches', icon: Layers, match: 'exact' },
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
        { to: paths.adminUsers, label: 'Users & passwords', icon: Shield, match: 'exact' },
        { to: paths.adminStudents, label: 'Students', icon: Users, match: 'exact' },
        { to: paths.adminAcademics, label: 'Classes & academics', icon: Layers, match: 'exact' },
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
