import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../constants/roles.js';
import { deviceController as defaultController } from '../controllers/deviceController.js';
import { requireRoles } from '../middleware/rbac.js';
import { requireAuth as defaultRequireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { createDeviceSchema, updateDeviceSchema } from '../validators/deviceValidators.js';

const idParams = z.object({ id: z.string().trim().min(4).max(64) });

export const createDeviceRouter = (
  controller = defaultController,
  authGuard = defaultRequireAuth,
) => {
  const router = Router();
  router.use(authGuard);

  router.get('/', requireRoles(ROLES.AUTHORITY, ROLES.ADMIN), controller.list);
  router.post('/', requireRoles(ROLES.ADMIN), validate({ body: createDeviceSchema }), controller.create);
  router.patch(
    '/:id',
    requireRoles(ROLES.ADMIN),
    validate({ params: idParams, body: updateDeviceSchema }),
    controller.update,
  );
  router.delete('/:id', requireRoles(ROLES.ADMIN), validate({ params: idParams }), controller.remove);

  return router;
};

export default createDeviceRouter();
