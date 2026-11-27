import { Router } from 'express';
import { ROLES } from '../constants/roles.js';
import { userController } from '../controllers/userController.js';
import { requireRoles } from '../middleware/rbac.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import {
  adminResetPasswordSchema,
  createUserSchema,
  deleteUserSchema,
  getUserSchema,
  listUsersSchema,
  updateUserSchema,
} from '../validators/userValidators.js';

export const createUserRouter = (controller = userController, authGuard = requireAuth) => {
  const router = Router();

  router.use(authGuard, requireRoles(ROLES.ADMIN));

  router.get('/', validate(listUsersSchema), controller.list);
  router.get('/:id', validate(getUserSchema), controller.getById);
  router.post('/', validate(createUserSchema), controller.create);
  router.patch('/:id', validate(updateUserSchema), controller.update);
  router.patch('/:id/password', validate(adminResetPasswordSchema), controller.resetPassword);
  router.delete('/:id', validate(deleteUserSchema), controller.remove);

  return router;
};

export default createUserRouter();
