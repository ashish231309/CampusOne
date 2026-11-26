import { Router } from 'express';
import { authController } from '../controllers/authController.js';
import { authRateLimit } from '../middleware/rateLimit.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import {
  loginSchema,
  logoutSchema,
  meSchema,
  refreshSchema,
} from '../validators/authValidators.js';

export const createAuthRouter = (controller = authController, authGuard = requireAuth) => {
  const router = Router();

  router.post('/login', authRateLimit, validate(loginSchema), controller.login);
  router.post('/refresh', authRateLimit, validate(refreshSchema), controller.refresh);
  router.post('/logout', validate(logoutSchema), controller.logout);
  router.get('/me', authGuard, validate(meSchema), controller.me);

  return router;
};

export default createAuthRouter();
