import {
  AlertTriangle,
  Award,
  Bell,
  CalendarDays,
  ClipboardCheck,
  CreditCard,
  FileSpreadsheet,
  Fingerprint,
  Layers,
  LayoutDashboard,
  QrCode,
  ScrollText,
  Shield,
  ShieldAlert,
  UserCheck,
  UserCircle,
  Users,
  Wrench,
} from 'lucide-react';

import { ROLES } from '../constants/roles.js';
import { paths } from '../routes/paths.js';

export const roleNavigation = {
  [ROLES.STUDENT]: [
    {
      label: 'Student Portal',
      items: [
        { to: paths.studentDashboard, label: 'Overview', icon: LayoutDashboard, match: 'exact' },
        { to: paths.studentAttendance, label: 'Attendance', icon: UserCheck, match: 'exact' },
        { to: paths.studentTimetable, label: 'Timetable', icon: CalendarDays, match: 'exact' },
        { to: paths.studentAssessments, label: 'Assessments', icon: ShieldAlert, match: 'prefix' },
        { to: paths.studentResults, label: 'Results & marks', icon: Award, match: 'exact' },
        { to: paths.studentEvents, label: 'Events & QR', icon: QrCode, match: 'exact' },
        { to: paths.studentFees, label: 'Fees & exam forms', icon: CreditCard, match: 'exact' },
        { to: paths.studentFines, label: 'Fines', icon: AlertTriangle, match: 'exact' },
        { to: paths.studentNotices, label: 'Notices & alerts', icon: Bell, match: 'exact' },
        { to: paths.studentProfile, label: 'My profile', icon: UserCircle, match: 'exact' },
      ],
    },
  ],

  [ROLES.FACULTY]: [
    {
      label: 'Faculty Desk',
      items: [
        { to: paths.facultyDashboard, label: 'Overview', icon: LayoutDashboard, match: 'exact' },
        { to: paths.facultyAttendance, label: 'Lecture attendance', icon: ClipboardCheck, match: 'exact' },
        { to: paths.facultyMarks, label: 'Marks & CSV upload', icon: FileSpreadsheet, match: 'exact' },
        { to: paths.facultyAssessments, label: 'Assessments & proctor', icon: ShieldAlert, match: 'exact' },
        { to: paths.facultyTimetable, label: 'Teaching timetable', icon: CalendarDays, match: 'exact' },
        { to: paths.facultyStudents, label: 'Assigned students', icon: Users, match: 'exact' },
        { to: paths.facultyNotices, label: 'Notices & alerts', icon: Bell, match: 'exact' },
      ],
    },
  ],

  [ROLES.AUTHORITY]: [
    {
      label: 'Academic Administration',
      items: [
        { to: paths.authorityDashboard, label: 'Overview & analytics', icon: LayoutDashboard, match: 'exact' },
        { to: paths.authorityFinance, label: 'Fees, fines & exam forms', icon: CreditCard, match: 'exact' },
        { to: paths.authorityDisciplinary, label: 'Disciplinary desk', icon: ShieldAlert, match: 'exact' },
        { to: paths.authorityStudents, label: 'Students', icon: Users, match: 'exact' },
        { to: paths.authorityClasses, label: 'Classes & branches', icon: Layers, match: 'exact' },
        { to: paths.authorityTimetable, label: 'Timetable manager', icon: CalendarDays, match: 'exact' },
        { to: paths.authorityEvents, label: 'Events & QR', icon: QrCode, match: 'exact' },
        { to: paths.authorityNotices, label: 'Notices & broadcasts', icon: Bell, match: 'exact' },
      ],
    },
  ],

  [ROLES.ADMIN]: [
    {
      label: 'System Administration',
      items: [
        { to: paths.adminDashboard, label: 'Control center', icon: LayoutDashboard, match: 'exact' },
        { to: paths.adminUsers, label: 'Users & passwords', icon: Shield, match: 'exact' },
        { to: paths.adminStudents, label: 'Students', icon: Users, match: 'exact' },
        { to: paths.adminAcademics, label: 'Classes & academics', icon: Layers, match: 'exact' },
        { to: paths.adminTimetable, label: 'Master timetable', icon: CalendarDays, match: 'exact' },
        { to: paths.adminDevices, label: 'Biometric devices', icon: Fingerprint, match: 'exact' },
        { to: paths.adminEvents, label: 'Events & QR', icon: QrCode, match: 'exact' },
        { to: paths.adminOverrides, label: 'Record overrides', icon: Wrench, match: 'exact' },
        { to: paths.adminAuditLogs, label: 'Audit logs', icon: ScrollText, match: 'exact' },
      ],
    },
  ],
};

export const isNavigationItemActive = (item, pathname) => {
  if (item.match === 'exact') return pathname === item.to;
  if (item.except?.includes(pathname)) return false;
  return pathname === item.to || pathname.startsWith(`${item.to}/`);
};
