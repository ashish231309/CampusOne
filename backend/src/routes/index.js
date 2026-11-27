import { Router } from 'express';
import adminRoutes from './adminRoutes.js';
import analyticsRoutes from './analyticsRoutes.js';
import assessmentRoutes from './assessmentRoutes.js';
import attendanceRoutes from './attendanceRoutes.js';
import authRoutes from './authRoutes.js';
import classRoutes from './classRoutes.js';
import courseRoutes from './courseRoutes.js';
import departmentRoutes from './departmentRoutes.js';
import deviceRoutes from './deviceRoutes.js';
import disciplinaryRoutes from './disciplinaryRoutes.js';
import eventRoutes from './eventRoutes.js';
import facultyRoutes from './facultyRoutes.js';
import { createExamFormsRouter, createFeesRouter, createFinesRouter } from './financeRoutes.js';
import healthRoutes from './healthRoutes.js';
import marksRoutes from './marksRoutes.js';
import noticeRoutes from './noticeRoutes.js';
import studentRoutes from './studentRoutes.js';
import timetableRoutes from './timetableRoutes.js';
import userRoutes from './userRoutes.js';

const defaultFeesRouter = createFeesRouter();
const defaultFinesRouter = createFinesRouter();
const defaultExamFormsRouter = createExamFormsRouter();

export const createApiRouter = ({
  authRouter = authRoutes,
  healthRouter = healthRoutes,
  userRouter = userRoutes,
  departmentRouter = departmentRoutes,
  classRouter = classRoutes,
  courseRouter = courseRoutes,
  studentRouter = studentRoutes,
  facultyRouter = facultyRoutes,
  timetableRouter = timetableRoutes,
  attendanceRouter = attendanceRoutes,
  deviceRouter = deviceRoutes,
  eventRouter = eventRoutes,
  feesRouter = defaultFeesRouter,
  finesRouter = defaultFinesRouter,
  examFormsRouter = defaultExamFormsRouter,
  noticeRouter = noticeRoutes,
  marksRouter = marksRoutes,
  assessmentRouter = assessmentRoutes,
  disciplinaryRouter = disciplinaryRoutes,
  analyticsRouter = analyticsRoutes,
  adminRouter = adminRoutes,
} = {}) => {
  const router = Router();

  router.use('/health', healthRouter);
  router.use('/auth', authRouter);
  router.use('/users', userRouter);
  router.use('/departments', departmentRouter);
  router.use('/classes', classRouter);
  router.use('/courses', courseRouter);
  router.use('/students', studentRouter);
  router.use('/faculty', facultyRouter);
  router.use('/timetable', timetableRouter);
  router.use('/attendance', attendanceRouter);
  router.use('/devices', deviceRouter);
  router.use('/events', eventRouter);
  router.use('/fees', feesRouter);
  router.use('/fines', finesRouter);
  router.use('/exam-forms', examFormsRouter);
  router.use('/notices', noticeRouter);
  router.use('/marks', marksRouter);
  router.use('/assessments', assessmentRouter);
  router.use('/disciplinary', disciplinaryRouter);
  router.use('/analytics', analyticsRouter);
  router.use('/admin', adminRouter);

  return router;
};

export default createApiRouter();
