import { z } from 'zod';

const idSchema = z.string().trim().min(4, 'Invalid identifier.').max(64);

export const listAuditLogsQuerySchema = z.object({
  action: z.string().trim().max(64).optional(),
  target_type: z.string().trim().max(64).optional(),
  actor_user_id: idSchema.optional(),
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export const recordOverrideSchema = z.object({
  target_type: z.enum(['attendance', 'fee', 'fine', 'exam_form', 'result']),
  target_id: idSchema,
  new_value: z.union([z.string().trim().min(1).max(64), z.number().min(0).max(1000)]),
  reason: z.string().trim().min(5, 'Mandatory override justification must be at least 5 characters.').max(500),
});
