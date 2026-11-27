import { Router } from 'express';
import { z } from 'zod';
import { ALL_ROLES, ROLES } from '../constants/roles.js';
import { eventController as defaultController } from '../controllers/eventController.js';
import { requireRoles } from '../middleware/rbac.js';
import { requireAuth as defaultRequireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { createEventSchema, scanEventQrSchema } from '../validators/eventValidators.js';

const idParams = z.object({ id: z.string().trim().min(4).max(64) });

export const createEventRouter = (
  controller = defaultController,
  authGuard = defaultRequireAuth,
) => {
  const router = Router();
  router.use(authGuard);

  router.get('/', requireRoles(...ALL_ROLES), controller.list);
  router.get('/:id', requireRoles(...ALL_ROLES), validate({ params: idParams }), controller.getById);
  router.post(
    '/',
    requireRoles(ROLES.AUTHORITY, ROLES.ADMIN),
    validate({ body: createEventSchema }),
    controller.create,
  );
  router.delete(
    '/:id',
    requireRoles(ROLES.AUTHORITY, ROLES.ADMIN),
    validate({ params: idParams }),
    controller.remove,
  );
  router.get(
    '/:id/qr-token',
    requireRoles(ROLES.AUTHORITY, ROLES.ADMIN),
    validate({ params: idParams }),
    controller.qrToken,
  );
  router.post(
    '/:id/scan',
    requireRoles(ROLES.STUDENT),
    validate({ params: idParams, body: scanEventQrSchema }),
    controller.scan,
  );
  router.get(
    '/:id/attendees',
    requireRoles(ROLES.AUTHORITY, ROLES.ADMIN),
    validate({ params: idParams }),
    controller.attendees,
  );

  return router;
};

export default createEventRouter();
