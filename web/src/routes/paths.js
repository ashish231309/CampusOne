import { ROLES } from '../constants/roles.js';

export const paths = {
  home: '/',
  login: '/login',
  dashboard: '/dashboard',

  // Student
  studentDashboard: '/student',
  studentTimetable: '/student/timetable',
  studentAttendance: '/student/attendance',
  studentFees: '/student/fees',
  studentFines: '/student/fines',
  studentNotices: '/student/notices',
  studentEvents: '/student/events',
  studentAssessments: '/student/assessments',
  studentAssessmentTake: '/student/assessments/:id/take',
  studentResults: '/student/results',
  studentProfile: '/student/profile',

  // Faculty
  facultyDashboard: '/faculty',
  facultyTimetable: '/faculty/timetable',
  facultyStudents: '/faculty/students',
  facultyAttendance: '/faculty/attendance',
  facultyMarks: '/faculty/marks',
  facultyAssessments: '/faculty/assessments',
  facultyNotices: '/faculty/notices',

  // Higher Authority (HOD / Registrar / Dean)
  authorityDashboard: '/authority',
  authorityStudents: '/authority/students',
  authorityClasses: '/authority/classes',
  authorityTimetable: '/authority/timetable',
  authorityFinance: '/authority/fees-fines',
  authorityFeesFines: '/authority/fees-fines',
  authorityDisciplinary: '/authority/disciplinary',
  authorityNotices: '/authority/notices',
  authorityEvents: '/authority/events',
  authorityEventQr: '/authority/events/:id/qr',

  // System Admin
  adminDashboard: '/admin',
  adminUsers: '/admin/users',
  adminStudents: '/admin/students',
  adminAcademics: '/admin/academics',
  adminTimetable: '/admin/timetable',
  adminDevices: '/admin/devices',
  adminEvents: '/admin/events',
  adminEventQr: '/admin/events/:id/qr',
  adminOverrides: '/admin/overrides',
  adminAuditLogs: '/admin/audit-logs',
};

export const getDashboardPathForRole = (role) => {
  switch (role) {
    case ROLES.STUDENT:
      return paths.studentDashboard;
    case ROLES.FACULTY:
      return paths.facultyDashboard;
    case ROLES.AUTHORITY:
      return paths.authorityDashboard;
    case ROLES.ADMIN:
      return paths.adminDashboard;
    default:
      return paths.login;
  }
};

export const getTimetablePathForRole = (role) => {
  switch (role) {
    case ROLES.STUDENT:
      return paths.studentTimetable;
    case ROLES.FACULTY:
      return paths.facultyTimetable;
    case ROLES.AUTHORITY:
      return paths.authorityTimetable;
    case ROLES.ADMIN:
      return paths.adminTimetable;
    default:
      return paths.login;
  }
};
