import { Router } from 'express';
import { ALL_ROLES, ROLES } from '../constants/roles.js';
import { timetableController } from '../controllers/timetableController.js';
import { requireRoles } from '../middleware/rbac.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import {
  createTimetableSchema,
  deleteTimetableSchema,
  getTimetableSchema,
  listTimetableSchema,
  updateTimetableSchema,
} from '../validators/timetableValidators.js';

export const createTimetableRouter = (
  controller = timetableController,
  authGuard = requireAuth,
) => {
  const router = Router();

  router.use(authGuard);

  router.get('/', requireRoles(...ALL_ROLES), validate(listTimetableSchema), controller.list);
  router.get('/:id', requireRoles(...ALL_ROLES), validate(getTimetableSchema), controller.getById);
  router.post(
    '/',
    requireRoles(ROLES.AUTHORITY, ROLES.ADMIN),
    validate(createTimetableSchema),
    controller.create,
  );
  router.patch(
    '/:id',
    requireRoles(ROLES.AUTHORITY, ROLES.ADMIN),
    validate(updateTimetableSchema),
    controller.update,
  );
  router.delete(
    '/:id',
    requireRoles(ROLES.AUTHORITY, ROLES.ADMIN),
    validate(deleteTimetableSchema),
    controller.remove,
  );

  return router;
};

export default createTimetableRouter();
