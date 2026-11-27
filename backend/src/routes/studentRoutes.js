import { Router } from 'express';
import { ALL_ROLES, ROLES } from '../constants/roles.js';
import { studentController } from '../controllers/studentController.js';
import { requireRoles } from '../middleware/rbac.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import {
  createStudentSchema,
  deleteStudentSchema,
  getStudentSchema,
  listStudentsSchema,
  updateSelfStudentSchema,
  updateStudentSchema,
} from '../validators/studentValidators.js';

export const createStudentRouter = (controller = studentController, authGuard = requireAuth) => {
  const router = Router();

  router.use(authGuard);

  router.get('/me', requireRoles(ROLES.STUDENT), controller.getSelf);
  router.patch(
    '/me',
    requireRoles(ROLES.STUDENT),
    validate(updateSelfStudentSchema),
    controller.updateSelf,
  );
  router.get('/', requireRoles(...ALL_ROLES), validate(listStudentsSchema), controller.list);
  router.get('/:id', requireRoles(...ALL_ROLES), validate(getStudentSchema), controller.getById);
  router.post(
    '/',
    requireRoles(ROLES.AUTHORITY, ROLES.ADMIN),
    validate(createStudentSchema),
    controller.create,
  );
  router.patch(
    '/:id',
    requireRoles(ROLES.AUTHORITY, ROLES.ADMIN),
    validate(updateStudentSchema),
    controller.update,
  );
  router.delete(
    '/:id',
    requireRoles(ROLES.AUTHORITY, ROLES.ADMIN),
    validate(deleteStudentSchema),
    controller.remove,
  );

  return router;
};

export default createStudentRouter();
