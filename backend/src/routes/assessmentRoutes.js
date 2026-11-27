import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../config/env.js';
import { ALL_ROLES, ROLES } from '../constants/roles.js';
import { assessmentController as defaultController } from '../controllers/assessmentController.js';
import { requireRoles } from '../middleware/rbac.js';
import { requireAuth as defaultRequireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import {
  createAssessmentSchema,
  flagEventSchema,
  gradeSubjectiveSchema,
  submitAssessmentSchema,
} from '../validators/assessmentValidators.js';

const idParams = z.object({ id: z.string().trim().min(4).max(64) });
const attemptParams = z.object({ attemptId: z.string().trim().min(4).max(64) });

// Dedicated rate limiter on proctoring flag endpoint (Master Spec Stage 6 hardening built-in!)
const proctorFlagLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.isTest,
  message: {
    success: false,
    error: { code: 'RATE_LIMITED', message: 'Too many proctoring events submitted.' },
  },
});

export const createAssessmentRouter = (
  controller = defaultController,
  authGuard = defaultRequireAuth,
) => {
  const router = Router();
  router.use(authGuard);

  router.get('/', requireRoles(...ALL_ROLES), controller.list);
  router.post(
    '/',
    requireRoles(ROLES.FACULTY, ROLES.ADMIN),
    validate({ body: createAssessmentSchema }),
    controller.create,
  );
  router.post(
    '/:id/start',
    requireRoles(ROLES.STUDENT),
    validate({ params: idParams }),
    controller.start,
  );
  router.post(
    '/:id/flag-event',
    proctorFlagLimiter,
    requireRoles(ROLES.STUDENT),
    validate({ params: idParams, body: flagEventSchema }),
    controller.flagEvent,
  );
  router.post(
    '/:id/submit',
    requireRoles(ROLES.STUDENT),
    validate({ params: idParams, body: submitAssessmentSchema }),
    controller.submit,
  );
  router.get(
    '/:id/attempts',
    requireRoles(ROLES.FACULTY, ROLES.AUTHORITY, ROLES.ADMIN),
    validate({ params: idParams }),
    controller.attempts,
  );
  router.patch(
    '/attempts/:attemptId/grade',
    requireRoles(ROLES.FACULTY, ROLES.ADMIN),
    validate({ params: attemptParams, body: gradeSubjectiveSchema }),
    controller.gradeSubjective,
  );

  return router;
};

export default createAssessmentRouter();
