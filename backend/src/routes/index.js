import { Router } from 'express';
import authRoutes from './authRoutes.js';
import healthRoutes from './healthRoutes.js';

export const createApiRouter = ({ authRouter = authRoutes, healthRouter = healthRoutes } = {}) => {
  const router = Router();

  router.use('/health', healthRouter);
  router.use('/auth', authRouter);

  return router;
};

export default createApiRouter();
