import { Router } from 'express';
import { ALL_ROLES, ROLES } from '../constants/roles.js';
import { classController } from '../controllers/classController.js';
import { requireRoles } from '../middleware/rbac.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import {
  createClassSchema,
  deleteClassSchema,
  getClassSchema,
  listClassesSchema,
  updateClassSchema,
} from '../validators/classValidators.js';

export const createClassRouter = (controller = classController, authGuard = requireAuth) => {
  const router = Router();

  router.use(authGuard);

  router.get('/', requireRoles(...ALL_ROLES), validate(listClassesSchema), controller.list);
  router.get('/:id', requireRoles(...ALL_ROLES), validate(getClassSchema), controller.getById);
  router.post(
    '/',
    requireRoles(ROLES.ADMIN, ROLES.AUTHORITY),
    validate(createClassSchema),
    controller.create,
  );
  router.patch(
    '/:id',
    requireRoles(ROLES.ADMIN, ROLES.AUTHORITY),
    validate(updateClassSchema),
    controller.update,
  );
  router.delete(
    '/:id',
    requireRoles(ROLES.ADMIN, ROLES.AUTHORITY),
    validate(deleteClassSchema),
    controller.remove,
  );

  return router;
};

export default createClassRouter();
