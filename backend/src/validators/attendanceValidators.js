import { z } from 'zod';

const uuid = z.string().trim().min(4, 'Invalid identifier.').max(64);

export const attendanceQuerySchema = z.object({
  student_id: uuid.optional(),
  course_id: uuid.optional(),
  class_id: uuid.optional(),
  section: z.string().trim().max(16).optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format.')
    .optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  source: z.enum(['biometric', 'manual', 'qr_event']).optional(),
  status: z.enum(['present', 'absent', 'late', 'excused', 'entry', 'exit']).optional(),
});

export const rosterQuerySchema = z.object({
  course_id: uuid,
  class_id: uuid.optional(),
  section: z.string().trim().max(16).optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format.')
    .optional(),
});

export const manualAttendanceSchema = z.object({
  course_id: uuid,
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format.')
    .optional(),
  entries: z
    .array(
      z.object({
        student_id: uuid,
        status: z.enum(['present', 'absent', 'late']),
      }),
    )
    .min(1, 'At least one student attendance entry is required.'),
});

export const biometricWebhookSchema = z.object({
  device_code: z.string().trim().min(2).max(80),
  fingerprint_template_ref: z.string().trim().min(2).max(120).optional(),
  roll_no: z.string().trim().min(2).max(60).optional(),
  student_id: uuid.optional(),
  timestamp: z.string().datetime().optional(),
  event_type: z.enum(['punch', 'entry', 'exit']).optional(),
});
