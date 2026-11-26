import { Building2, CalendarDays, GraduationCap, Shield, Users } from 'lucide-react';

import { AppLayout } from './AppLayout.jsx';
import { roleNavigation } from '../../config/navigation.js';
import { ROLES } from '../../constants/roles.js';
import { useAuth } from '../../context/authContext.js';
import { paths } from '../../routes/paths.js';

export const StudentLayout = () => {
  const { user } = useAuth();
  const profile = user?.student_profile;

  return (
    <AppLayout
      navigationGroups={roleNavigation[ROLES.STUDENT]}
      homePath={paths.studentDashboard}
      roleEyebrow="CampusOne · Student"
      primaryAction={{
        to: paths.studentTimetable,
        label: 'Weekly timetable',
        icon: CalendarDays,
      }}
      roleCard={{
        icon: GraduationCap,
        title: profile ? `${profile.department} · Section ${profile.section}` : 'Student Portal',
        copy: profile?.roll_no
          ? `Roll No. ${profile.roll_no} · Year ${profile.year} (${profile.course}).`
          : 'Your timetable and records are scoped strictly to your own account.',
        ctaTo: paths.studentTimetable,
        ctaLabel: 'Open timetable',
      }}
    />
  );
};

export const FacultyLayout = () => {
  const { user } = useAuth();
  const profile = user?.faculty_profile;

  return (
    <AppLayout
      navigationGroups={roleNavigation[ROLES.FACULTY]}
      homePath={paths.facultyDashboard}
      roleEyebrow="CampusOne · Faculty"
      primaryAction={{
        to: paths.facultyTimetable,
        label: 'Teaching timetable',
        icon: CalendarDays,
      }}
      roleCard={{
        icon: Users,
        title: profile ? `${profile.department} Department` : 'Faculty Desk',
        copy: profile?.designation
          ? `${profile.designation} · View your assigned lecture schedule and rooms.`
          : 'View your weekly classes, rooms and assigned lecture periods.',
        ctaTo: paths.facultyTimetable,
        ctaLabel: 'View schedule',
      }}
    />
  );
};

export const AuthorityLayout = () => {
  const { departmentScope } = useAuth();
  const scopeLabel =
    String(departmentScope ?? '').toUpperCase() === 'ALL'
      ? 'All departments (Campus-wide)'
      : `Department scope: ${departmentScope ?? 'Unassigned'}`;

  return (
    <AppLayout
      navigationGroups={roleNavigation[ROLES.AUTHORITY]}
      homePath={paths.authorityDashboard}
      roleEyebrow={`CampusOne · Authority (${departmentScope ?? 'Scoped'})`}
      primaryAction={{
        to: paths.authorityTimetable,
        label: 'Manage timetable',
        icon: CalendarDays,
      }}
      roleCard={{
        icon: Building2,
        title: 'Higher Authority',
        copy: `${scopeLabel}. Schedule changes enforce faculty and room conflict checks.`,
        ctaTo: paths.authorityTimetable,
        ctaLabel: 'Open timetable',
      }}
    />
  );
};

export const AdminLayout = () => (
  <AppLayout
    navigationGroups={roleNavigation[ROLES.ADMIN]}
    homePath={paths.adminDashboard}
    roleEyebrow="CampusOne · Administrator"
    primaryAction={{
      to: paths.adminTimetable,
      label: 'Master timetable',
      icon: CalendarDays,
    }}
    roleCard={{
      icon: Shield,
      title: 'System Administrator',
      copy: 'Unrestricted campus-wide master schedule access with full conflict validation and audit logging.',
      ctaTo: paths.adminTimetable,
      ctaLabel: 'Manage timetable',
    }}
  />
);
