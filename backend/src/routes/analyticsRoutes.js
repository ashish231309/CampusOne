import { Router } from 'express';

import { ROLES } from '../constants/roles.js';
import { analyticsController } from '../controllers/analyticsController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRoles } from '../middleware/rbac.js';

export const createAnalyticsRouter = ({
  authMiddleware = requireAuth,
  controller = analyticsController,
} = {}) => {
  const router = Router();
  router.use(authMiddleware);

  router.get('/overview', requireRoles(ROLES.ADMIN, ROLES.AUTHORITY), controller.overview);

  return router;
};

export default createAnalyticsRouter();
