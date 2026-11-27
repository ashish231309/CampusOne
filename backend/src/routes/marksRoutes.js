import { Router } from 'express';
import { ALL_ROLES, ROLES } from '../constants/roles.js';
import { marksController as defaultController } from '../controllers/marksController.js';
import { requireRoles } from '../middleware/rbac.js';
import { requireAuth as defaultRequireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import {
  bulkMarksSchema,
  createExamSchema,
  marksQuerySchema,
} from '../validators/marksValidators.js';

export const createMarksRouter = (
  controller = defaultController,
  authGuard = defaultRequireAuth,
) => {
  const router = Router();
  router.use(authGuard);

  router.get(
    '/exams',
    requireRoles(...ALL_ROLES),
    validate({ query: marksQuerySchema }),
    controller.listExams,
  );
  router.post(
    '/exams',
    requireRoles(ROLES.FACULTY, ROLES.AUTHORITY, ROLES.ADMIN),
    validate({ body: createExamSchema }),
    controller.createExam,
  );
  router.get(
    '/',
    requireRoles(...ALL_ROLES),
    validate({ query: marksQuerySchema }),
    controller.listMarks,
  );
  router.post(
    '/bulk',
    requireRoles(ROLES.FACULTY, ROLES.AUTHORITY, ROLES.ADMIN),
    validate({ body: bulkMarksSchema }),
    controller.upsertBulkMarks,
  );

  return router;
};

export default createMarksRouter();
