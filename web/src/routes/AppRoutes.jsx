import { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';

import { PublicLayout } from '../components/layout/PublicLayout.jsx';
import {
  AdminLayout,
  AuthorityLayout,
  FacultyLayout,
  StudentLayout,
} from '../components/layout/RoleLayouts.jsx';
import { ProtectedRoute, RoleHomeRedirect } from '../components/routing/ProtectedRoute.jsx';
import { PageLoader } from '../components/ui/Spinner.jsx';
import { ROLES } from '../constants/roles.js';
import { paths } from './paths.js';

const LandingPage = lazy(() => import('../pages/LandingPage.jsx'));
const LoginPage = lazy(() => import('../pages/LoginPage.jsx'));
const TimetablePage = lazy(() => import('../pages/TimetablePage.jsx'));
const StudentsPage = lazy(() => import('../pages/StudentsPage.jsx'));
const ClassesAcademicsPage = lazy(() => import('../pages/ClassesAcademicsPage.jsx'));
const AdminUsersPage = lazy(() => import('../pages/AdminUsersPage.jsx'));
const NoticesPage = lazy(() => import('../pages/NoticesPage.jsx'));
const EventsPage = lazy(() => import('../pages/EventsPage.jsx'));
const EventQrProjectorPage = lazy(() => import('../pages/EventQrProjectorPage.jsx'));

const StudentDashboardPage = lazy(() => import('../pages/student/StudentDashboardPage.jsx'));
const StudentAttendancePage = lazy(() => import('../pages/student/StudentAttendancePage.jsx'));
const StudentFeesPage = lazy(() => import('../pages/student/StudentFeesPage.jsx'));
const StudentFinesPage = lazy(() => import('../pages/student/StudentFinesPage.jsx'));
const StudentProfilePage = lazy(() => import('../pages/student/StudentProfilePage.jsx'));
const StudentResultsPage = lazy(() => import('../pages/student/StudentResultsPage.jsx'));
const StudentAssessmentsPage = lazy(() => import('../pages/student/StudentAssessmentsPage.jsx'));
const AssessmentRunnerPage = lazy(() => import('../pages/student/AssessmentRunnerPage.jsx'));

const FacultyDashboardPage = lazy(() => import('../pages/faculty/FacultyDashboardPage.jsx'));
const FacultyAttendancePage = lazy(() => import('../pages/faculty/FacultyAttendancePage.jsx'));
const FacultyMarksPage = lazy(() => import('../pages/faculty/FacultyMarksPage.jsx'));
const FacultyAssessmentsPage = lazy(() => import('../pages/faculty/FacultyAssessmentsPage.jsx'));

const AuthorityDashboardPage = lazy(() => import('../pages/authority/AuthorityDashboardPage.jsx'));
const AuthorityFinanceExamsPage = lazy(() => import('../pages/authority/AuthorityFinanceExamsPage.jsx'));
const AuthorityDisciplinaryPage = lazy(() => import('../pages/authority/AuthorityDisciplinaryPage.jsx'));

const AdminDashboardPage = lazy(() => import('../pages/admin/AdminDashboardPage.jsx'));
const DevicesPage = lazy(() => import('../pages/admin/DevicesPage.jsx'));
const AdminAuditLogsPage = lazy(() => import('../pages/admin/AdminAuditLogsPage.jsx'));
const AdminOverridesPage = lazy(() => import('../pages/admin/AdminOverridesPage.jsx'));

const NotFoundPage = lazy(() => import('../pages/NotFoundPage.jsx'));

export const AppRoutes = () => (
  <Suspense fallback={<PageLoader />}>
    <Routes>
      <Route path={paths.home} element={<LandingPage />} />

      <Route element={<PublicLayout />}>
        <Route path={paths.login} element={<LoginPage />} />
      </Route>

      <Route path={paths.dashboard} element={<RoleHomeRedirect />} />
      <Route path="/session" element={<RoleHomeRedirect />} />

      {/* Student Dashboard Layout */}
      <Route element={<ProtectedRoute allowedRoles={[ROLES.STUDENT]} />}>
        <Route element={<StudentLayout />}>
          <Route path={paths.studentDashboard} element={<StudentDashboardPage />} />
          <Route path={paths.studentAttendance} element={<StudentAttendancePage />} />
          <Route path={paths.studentTimetable} element={<TimetablePage />} />
          <Route path={paths.studentAssessments} element={<StudentAssessmentsPage />} />
          <Route path={paths.studentAssessmentTake} element={<AssessmentRunnerPage />} />
          <Route path={paths.studentResults} element={<StudentResultsPage />} />
          <Route path={paths.studentEvents} element={<EventsPage />} />
          <Route path={paths.studentFees} element={<StudentFeesPage />} />
          <Route path={paths.studentFines} element={<StudentFinesPage />} />
          <Route path={paths.studentNotices} element={<NoticesPage />} />
          <Route path={paths.studentProfile} element={<StudentProfilePage />} />
        </Route>
      </Route>

      {/* Faculty Dashboard Layout */}
      <Route element={<ProtectedRoute allowedRoles={[ROLES.FACULTY]} />}>
        <Route element={<FacultyLayout />}>
          <Route path={paths.facultyDashboard} element={<FacultyDashboardPage />} />
          <Route path={paths.facultyAttendance} element={<FacultyAttendancePage />} />
          <Route path={paths.facultyMarks} element={<FacultyMarksPage />} />
          <Route path={paths.facultyAssessments} element={<FacultyAssessmentsPage />} />
          <Route path={paths.facultyTimetable} element={<TimetablePage />} />
          <Route path={paths.facultyStudents} element={<StudentsPage />} />
          <Route path={paths.facultyNotices} element={<NoticesPage />} />
        </Route>
      </Route>

      {/* Higher Authority Dashboard Layout (HOD / Registrar / Dean) */}
      <Route element={<ProtectedRoute allowedRoles={[ROLES.AUTHORITY]} />}>
        <Route element={<AuthorityLayout />}>
          <Route path={paths.authorityDashboard} element={<AuthorityDashboardPage />} />
          <Route path={paths.authorityFinance} element={<AuthorityFinanceExamsPage />} />
          <Route path={paths.authorityDisciplinary} element={<AuthorityDisciplinaryPage />} />
          <Route path={paths.authorityStudents} element={<StudentsPage />} />
          <Route path={paths.authorityClasses} element={<ClassesAcademicsPage />} />
          <Route path={paths.authorityTimetable} element={<TimetablePage />} />
          <Route path={paths.authorityEvents} element={<EventsPage />} />
          <Route path={paths.authorityEventQr} element={<EventQrProjectorPage />} />
          <Route path={paths.authorityNotices} element={<NoticesPage />} />
        </Route>
      </Route>

      {/* System Administrator Dashboard Layout */}
      <Route element={<ProtectedRoute allowedRoles={[ROLES.ADMIN]} />}>
        <Route element={<AdminLayout />}>
          <Route path={paths.adminDashboard} element={<AdminDashboardPage />} />
          <Route path={paths.adminUsers} element={<AdminUsersPage />} />
          <Route path={paths.adminStudents} element={<StudentsPage />} />
          <Route path={paths.adminAcademics} element={<ClassesAcademicsPage />} />
          <Route path={paths.adminTimetable} element={<TimetablePage />} />
          <Route path={paths.adminDevices} element={<DevicesPage />} />
          <Route path={paths.adminEvents} element={<EventsPage />} />
          <Route path={paths.adminEventQr} element={<EventQrProjectorPage />} />
          <Route path={paths.adminOverrides} element={<AdminOverridesPage />} />
          <Route path={paths.adminAuditLogs} element={<AdminAuditLogsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  </Suspense>
);
