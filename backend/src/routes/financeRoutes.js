import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../constants/roles.js';
import { financeController as defaultController } from '../controllers/financeController.js';
import { requireRoles } from '../middleware/rbac.js';
import { requireAuth as defaultRequireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import {
  createExamFormSchema,
  createFeeSchema,
  createFineSchema,
  financeQuerySchema,
  recordPaymentSchema,
  reviewExamFormSchema,
  updateFineSchema,
} from '../validators/financeValidators.js';

const idParams = z.object({ id: z.string().trim().min(4, 'Invalid identifier.').max(64) });

export const createFeesRouter = (
  controller = defaultController,
  authGuard = defaultRequireAuth,
) => {
  const router = Router();
  router.use(authGuard);

  router.get(
    '/',
    requireRoles(ROLES.STUDENT, ROLES.AUTHORITY, ROLES.ADMIN),
    validate({ query: financeQuerySchema }),
    controller.listFees,
  );
  router.post(
    '/',
    requireRoles(ROLES.AUTHORITY, ROLES.ADMIN),
    validate({ body: createFeeSchema }),
    controller.createFee,
  );
  router.post(
    '/:id/payments',
    requireRoles(ROLES.AUTHORITY, ROLES.ADMIN),
    validate({ params: idParams, body: recordPaymentSchema }),
    controller.recordPayment,
  );
  return router;
};

export const createFinesRouter = (
  controller = defaultController,
  authGuard = defaultRequireAuth,
) => {
  const router = Router();
  router.use(authGuard);

  router.get(
    '/',
    requireRoles(ROLES.STUDENT, ROLES.AUTHORITY, ROLES.ADMIN),
    validate({ query: financeQuerySchema }),
    controller.listFines,
  );
  router.post(
    '/',
    requireRoles(ROLES.AUTHORITY, ROLES.ADMIN),
    validate({ body: createFineSchema }),
    controller.createFine,
  );
  router.patch(
    '/:id',
    requireRoles(ROLES.AUTHORITY, ROLES.ADMIN),
    validate({ params: idParams, body: updateFineSchema }),
    controller.updateFine,
  );
  return router;
};

export const createExamFormsRouter = (
  controller = defaultController,
  authGuard = defaultRequireAuth,
) => {
  const router = Router();
  router.use(authGuard);

  router.get(
    '/',
    requireRoles(ROLES.STUDENT, ROLES.AUTHORITY, ROLES.ADMIN),
    validate({ query: financeQuerySchema }),
    controller.listExamForms,
  );
  router.post(
    '/',
    requireRoles(ROLES.STUDENT, ROLES.AUTHORITY, ROLES.ADMIN),
    validate({ body: createExamFormSchema }),
    controller.submitExamForm,
  );
  router.patch(
    '/:id',
    requireRoles(ROLES.AUTHORITY, ROLES.ADMIN),
    validate({ params: idParams, body: reviewExamFormSchema }),
    controller.reviewExamForm,
  );
  return router;
};
