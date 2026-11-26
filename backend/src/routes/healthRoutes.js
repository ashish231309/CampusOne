import { Router } from 'express';
import { z } from 'zod';
import { getHealth } from '../controllers/healthController.js';
import { validate } from '../middleware/validate.js';

const router = Router();

router.get('/', validate({ query: z.object({}).strict() }), getHealth);

export default router;
