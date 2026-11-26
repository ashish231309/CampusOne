import { Router } from 'express';
import { ALL_ROLES, ROLES } from '../constants/roles.js';
import { departmentController } from '../controllers/departmentController.js';
import { requireRoles } from '../middleware/rbac.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import {
  createDepartmentSchema,
  deleteDepartmentSchema,
  getDepartmentSchema,
  listDepartmentsSchema,
  updateDepartmentSchema,
} from '../validators/departmentValidators.js';

export const createDepartmentRouter = (
  controller = departmentController,
  authGuard = requireAuth,
) => {
  const router = Router();

  router.use(authGuard);

  router.get('/', requireRoles(...ALL_ROLES), validate(listDepartmentsSchema), controller.list);
  router.get('/:id', requireRoles(...ALL_ROLES), validate(getDepartmentSchema), controller.getById);
  router.post('/', requireRoles(ROLES.ADMIN), validate(createDepartmentSchema), controller.create);
  router.patch('/:id', requireRoles(ROLES.ADMIN), validate(updateDepartmentSchema), controller.update);
  router.delete('/:id', requireRoles(ROLES.ADMIN), validate(deleteDepartmentSchema), controller.remove);

  return router;
};

export default createDepartmentRouter();
