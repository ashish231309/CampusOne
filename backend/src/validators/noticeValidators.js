import { z } from 'zod';

export const noticeQuerySchema = z.object({
  type: z.enum(['notice', 'alert', 'reschedule', 'event']).optional(),
  unreadOnly: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  search: z.string().trim().max(120).optional(),
});

export const createNoticeSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(180),
  content: z.string().trim().min(5, 'Content must be at least 5 characters.').max(4000),
  type: z.enum(['notice', 'alert', 'reschedule', 'event']).default('notice'),
  target_scope: z.string().trim().min(2).max(80).default('ALL'),
});
