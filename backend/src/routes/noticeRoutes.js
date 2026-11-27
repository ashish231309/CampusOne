import { Router } from 'express';
import { z } from 'zod';
import { ALL_ROLES, ROLES } from '../constants/roles.js';
import { noticeController as defaultController } from '../controllers/noticeController.js';
import { requireRoles } from '../middleware/rbac.js';
import { requireAuth as defaultRequireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { createNoticeSchema, noticeQuerySchema } from '../validators/noticeValidators.js';

const idParams = z.object({ id: z.string().trim().min(4, 'Invalid identifier.').max(64) });

export const createNoticeRouter = (
  controller = defaultController,
  authGuard = defaultRequireAuth,
) => {
  const router = Router();
  router.use(authGuard);

  router.get(
    '/',
    requireRoles(...ALL_ROLES),
    validate({ query: noticeQuerySchema }),
    controller.list,
  );

  router.post(
    '/',
    requireRoles(ROLES.FACULTY, ROLES.AUTHORITY, ROLES.ADMIN),
    validate({ body: createNoticeSchema }),
    controller.create,
  );

  router.post('/read-all', requireRoles(...ALL_ROLES), controller.markAllRead);

  router.post(
    '/:id/read',
    requireRoles(...ALL_ROLES),
    validate({ params: idParams }),
    controller.markRead,
  );

  router.delete(
    '/:id',
    requireRoles(ROLES.FACULTY, ROLES.AUTHORITY, ROLES.ADMIN),
    validate({ params: idParams }),
    controller.remove,
  );

  return router;
};

export default createNoticeRouter();
