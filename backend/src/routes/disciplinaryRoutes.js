import { Router } from 'express';

import { ROLES } from '../constants/roles.js';
import { disciplinaryController } from '../controllers/disciplinaryController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRoles } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import {
  createDisciplinarySchema,
  listDisciplinaryQuerySchema,
} from '../validators/disciplinaryValidators.js';

export const createDisciplinaryRouter = ({
  authMiddleware = requireAuth,
  controller = disciplinaryController,
} = {}) => {
  const router = Router();
  router.use(authMiddleware);

  router.get(
    '/',
    requireRoles(ROLES.ADMIN, ROLES.AUTHORITY, ROLES.STUDENT),
    validate({ query: listDisciplinaryQuerySchema }),
    controller.list,
  );

  router.post(
    '/',
    requireRoles(ROLES.ADMIN, ROLES.AUTHORITY),
    validate({ body: createDisciplinarySchema }),
    controller.create,
  );

  return router;
};

export default createDisciplinaryRouter();
