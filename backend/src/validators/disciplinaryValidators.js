import { z } from 'zod';

const idSchema = z.string().trim().min(4, 'Invalid identifier.').max(64);

export const createDisciplinarySchema = z.object({
  student_id: idSchema,
  action_type: z.enum(['block', 'restrict', 'unblock']),
  reason: z.string().trim().min(5, 'Please provide a clear disciplinary reason (min 5 characters).').max(500),
});

export const listDisciplinaryQuerySchema = z.object({
  student_id: idSchema.optional(),
  action_type: z.enum(['block', 'restrict', 'unblock']).optional(),
  department: z.string().trim().max(32).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});
