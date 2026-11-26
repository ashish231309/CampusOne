import { Router } from 'express';
import authRoutes from './authRoutes.js';
import courseRoutes from './courseRoutes.js';
import departmentRoutes from './departmentRoutes.js';
import facultyRoutes from './facultyRoutes.js';
import healthRoutes from './healthRoutes.js';
import studentRoutes from './studentRoutes.js';
import timetableRoutes from './timetableRoutes.js';

export const createApiRouter = ({
  authRouter = authRoutes,
  healthRouter = healthRoutes,
  departmentRouter = departmentRoutes,
  courseRouter = courseRoutes,
  studentRouter = studentRoutes,
  facultyRouter = facultyRoutes,
  timetableRouter = timetableRoutes,
} = {}) => {
  const router = Router();

  router.use('/health', healthRouter);
  router.use('/auth', authRouter);
  router.use('/departments', departmentRouter);
  router.use('/courses', courseRouter);
  router.use('/students', studentRouter);
  router.use('/faculty', facultyRouter);
  router.use('/timetable', timetableRouter);

  return router;
};

export default createApiRouter();
