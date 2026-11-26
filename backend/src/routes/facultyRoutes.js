import { Router } from 'express';
import { ROLES } from '../constants/roles.js';
import { facultyController } from '../controllers/facultyController.js';
import { requireRoles } from '../middleware/rbac.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import {
  createFacultySchema,
  deleteFacultySchema,
  getFacultySchema,
  listFacultySchema,
  updateFacultySchema,
} from '../validators/facultyValidators.js';

export const createFacultyRouter = (controller = facultyController, authGuard = requireAuth) => {
  const router = Router();

  router.use(authGuard);

  router.get(
    '/',
    requireRoles(ROLES.FACULTY, ROLES.AUTHORITY, ROLES.ADMIN),
    validate(listFacultySchema),
    controller.list,
  );
  router.get(
    '/:id',
    requireRoles(ROLES.FACULTY, ROLES.AUTHORITY, ROLES.ADMIN),
    validate(getFacultySchema),
    controller.getById,
  );
  router.post('/', requireRoles(ROLES.ADMIN), validate(createFacultySchema), controller.create);
  router.patch('/:id', requireRoles(ROLES.ADMIN), validate(updateFacultySchema), controller.update);
  router.delete('/:id', requireRoles(ROLES.ADMIN), validate(deleteFacultySchema), controller.remove);

  return router;
};

export default createFacultyRouter();
