import { Router } from 'express';

import { ROLES } from '../constants/roles.js';
import { adminController } from '../controllers/adminController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRoles } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { listAuditLogsQuerySchema, recordOverrideSchema } from '../validators/adminValidators.js';

export const createAdminRouter = ({
  authMiddleware = requireAuth,
  controller = adminController,
} = {}) => {
  const router = Router();
  router.use(authMiddleware);
  router.use(requireRoles(ROLES.ADMIN));

  router.get('/audit-logs', validate({ query: listAuditLogsQuerySchema }), controller.listAuditLogs);
  router.get('/system-health', controller.systemHealth);
  router.post('/overrides', validate({ body: recordOverrideSchema }), controller.overrideRecord);

  return router;
};

export default createAdminRouter();
