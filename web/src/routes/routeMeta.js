import { matchPath } from 'react-router-dom';
import { appConfig } from '../config/app.js';
import { paths } from './paths.js';

export const routeMeta = [
  { path: paths.home, label: 'Overview', title: `${appConfig.name} — ${appConfig.tagline}` },
  { path: paths.login, label: 'Sign in', title: `Sign in — ${appConfig.name}` },

  // Student
  { path: paths.studentDashboard, label: 'Student Dashboard', title: `Student Dashboard — ${appConfig.name}` },
  { path: paths.studentTimetable, label: 'Weekly Timetable', title: `Timetable — ${appConfig.name}` },
  { path: paths.studentAttendance, label: 'Attendance', title: `Attendance — ${appConfig.name}` },
  { path: paths.studentFees, label: 'Fees & Payments', title: `Fees — ${appConfig.name}` },
  { path: paths.studentFines, label: 'Fines', title: `Fines — ${appConfig.name}` },
  { path: paths.studentNotices, label: 'Notices & Alerts', title: `Notices — ${appConfig.name}` },
  { path: paths.studentEvents, label: 'Campus Events & QR', title: `Events — ${appConfig.name}` },
  { path: paths.studentAssessments, label: 'Assessments', title: `Assessments — ${appConfig.name}` },
  { path: paths.studentAssessmentTake, label: 'Proctored Exam', title: `Exam — ${appConfig.name}` },
  { path: paths.studentResults, label: 'Results & Marks', title: `Results — ${appConfig.name}` },
  { path: paths.studentProfile, label: 'My Profile', title: `Profile — ${appConfig.name}` },

  // Faculty
  { path: paths.facultyDashboard, label: 'Faculty Dashboard', title: `Faculty Dashboard — ${appConfig.name}` },
  { path: paths.facultyTimetable, label: 'Teaching Timetable', title: `Teaching Timetable — ${appConfig.name}` },
  { path: paths.facultyStudents, label: 'Assigned Students', title: `Students — ${appConfig.name}` },
  { path: paths.facultyAttendance, label: 'Lecture Attendance', title: `Attendance — ${appConfig.name}` },
  { path: paths.facultyMarks, label: 'Marks & Results', title: `Marks Entry — ${appConfig.name}` },
  { path: paths.facultyAssessments, label: 'Assessments & Proctoring', title: `Assessments — ${appConfig.name}` },
  { path: paths.facultyNotices, label: 'Notices', title: `Notices — ${appConfig.name}` },

  // Authority
  { path: paths.authorityDashboard, label: 'Authority Dashboard', title: `Authority Dashboard — ${appConfig.name}` },
  { path: paths.authorityStudents, label: 'Students Directory', title: `Students — ${appConfig.name}` },
  { path: paths.authorityClasses, label: 'Classes & Branches', title: `Classes — ${appConfig.name}` },
  { path: paths.authorityTimetable, label: 'Department Timetable', title: `Department Timetable — ${appConfig.name}` },
  { path: paths.authorityFinance, label: 'Fees, Fines & Exam Forms', title: `Fees & Fines — ${appConfig.name}` },
  { path: paths.authorityDisciplinary, label: 'Disciplinary Actions', title: `Disciplinary — ${appConfig.name}` },
  { path: paths.authorityNotices, label: 'Notices & Broadcasts', title: `Notices — ${appConfig.name}` },
  { path: paths.authorityEvents, label: 'Events & QR Attendance', title: `Events — ${appConfig.name}` },
  { path: paths.authorityEventQr, label: 'Venue QR Projector', title: `Event QR — ${appConfig.name}` },

  // Admin
  { path: paths.adminDashboard, label: 'Admin Dashboard', title: `Admin Dashboard — ${appConfig.name}` },
  { path: paths.adminUsers, label: 'Users & Passwords', title: `Users — ${appConfig.name}` },
  { path: paths.adminStudents, label: 'Students Directory', title: `Students — ${appConfig.name}` },
  { path: paths.adminAcademics, label: 'Classes & Master Data', title: `Classes & Academics — ${appConfig.name}` },
  { path: paths.adminTimetable, label: 'Master Timetable', title: `Master Timetable — ${appConfig.name}` },
  { path: paths.adminDevices, label: 'Biometric Devices & Logs', title: `Devices — ${appConfig.name}` },
  { path: paths.adminEvents, label: 'Campus Events & QR', title: `Events — ${appConfig.name}` },
  { path: paths.adminEventQr, label: 'Venue QR Projector', title: `Event QR — ${appConfig.name}` },
  { path: paths.adminOverrides, label: 'Record Overrides', title: `Overrides — ${appConfig.name}` },
  { path: paths.adminAuditLogs, label: 'System Audit Logs', title: `Audit Logs — ${appConfig.name}` },
];

export const matchRouteMeta = (pathname) =>
  routeMeta.find((entry) => matchPath({ path: entry.path, end: true }, pathname)) ?? {
    path: '*',
    label: 'Page not found',
    title: `Not found — ${appConfig.name}`,
  };

export const routeTitle = (pathname) => matchRouteMeta(pathname).title;
