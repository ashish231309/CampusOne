import { Router } from 'express';
import { ALL_ROLES, ROLES } from '../constants/roles.js';
import { courseController } from '../controllers/courseController.js';
import { requireRoles } from '../middleware/rbac.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import {
  createCourseSchema,
  deleteCourseSchema,
  getCourseSchema,
  listCoursesSchema,
  updateCourseSchema,
} from '../validators/courseValidators.js';

export const createCourseRouter = (controller = courseController, authGuard = requireAuth) => {
  const router = Router();

  router.use(authGuard);

  router.get('/', requireRoles(...ALL_ROLES), validate(listCoursesSchema), controller.list);
  router.get('/:id', requireRoles(...ALL_ROLES), validate(getCourseSchema), controller.getById);
  router.post('/', requireRoles(ROLES.ADMIN), validate(createCourseSchema), controller.create);
  router.patch('/:id', requireRoles(ROLES.ADMIN), validate(updateCourseSchema), controller.update);
  router.delete('/:id', requireRoles(ROLES.ADMIN), validate(deleteCourseSchema), controller.remove);

  return router;
};

export default createCourseRouter();
