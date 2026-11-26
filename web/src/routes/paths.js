import { ROLES } from '../constants/roles.js';

export const paths = {
  home: '/',
  login: '/login',
  dashboard: '/dashboard',

  studentDashboard: '/student',
  studentTimetable: '/student/timetable',

  facultyDashboard: '/faculty',
  facultyTimetable: '/faculty/timetable',

  authorityDashboard: '/authority',
  authorityTimetable: '/authority/timetable',

  adminDashboard: '/admin',
  adminTimetable: '/admin/timetable',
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
