import { Router } from 'express';
import { ALL_ROLES, ROLES } from '../constants/roles.js';
import { attendanceController as defaultController } from '../controllers/attendanceController.js';
import { requireRoles } from '../middleware/rbac.js';
import { requireAuth as defaultRequireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import {
  attendanceQuerySchema,
  biometricWebhookSchema,
  manualAttendanceSchema,
  rosterQuerySchema,
} from '../validators/attendanceValidators.js';

export const createAttendanceRouter = (
  controller = defaultController,
  authGuard = defaultRequireAuth,
) => {
  const router = Router();

  // Biometric bridge webhook — authenticates via X-Device-Api-Key header (not JWT)
  router.post('/biometric', validate({ body: biometricWebhookSchema }), controller.biometricWebhook);

  router.use(authGuard);

  router.get(
    '/summary',
    requireRoles(...ALL_ROLES),
    validate({ query: attendanceQuerySchema }),
    controller.summary,
  );

  router.get(
    '/roster',
    requireRoles(ROLES.FACULTY, ROLES.AUTHORITY, ROLES.ADMIN),
    validate({ query: rosterQuerySchema }),
    controller.roster,
  );

  router.get(
    '/',
    requireRoles(...ALL_ROLES),
    validate({ query: attendanceQuerySchema }),
    controller.list,
  );

  router.post(
    '/manual',
    requireRoles(ROLES.FACULTY, ROLES.AUTHORITY, ROLES.ADMIN),
    validate({ body: manualAttendanceSchema }),
    controller.markManual,
  );

  return router;
};

export default createAttendanceRouter();
