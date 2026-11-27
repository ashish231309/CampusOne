import { z } from 'zod';

const uuid = z.string().trim().min(4, 'Invalid identifier.').max(64);

export const financeQuerySchema = z.object({
  student_id: uuid.optional(),
  status: z.string().trim().max(32).optional(),
  department: z.string().trim().max(32).optional(),
});

export const createFeeSchema = z.object({
  student_id: uuid,
  label: z.string().trim().min(2).max(160).default('Semester Tuition Fee'),
  total_amount: z.coerce.number().positive('Total amount must be positive.'),
  paid_amount: z.coerce.number().min(0).default(0),
  due_date: z.string().min(4, 'Due date is required.'),
});

export const recordPaymentSchema = z.object({
  amount: z.coerce.number().positive('Payment amount must be positive.'),
  method: z.string().trim().min(2).max(40).default('UPI'),
  reference_no: z.string().trim().max(80).optional().nullable(),
});

export const createFineSchema = z.object({
  student_id: uuid,
  amount: z.coerce.number().positive('Fine amount must be positive.'),
  reason: z.string().trim().min(3, 'Reason is required.').max(300),
});

export const updateFineSchema = z.object({
  status: z.enum(['unpaid', 'paid', 'waived']),
  reason: z.string().trim().min(3).max(300).optional(),
});

export const createExamFormSchema = z.object({
  student_id: uuid.optional(),
  semester: z.coerce.number().int().min(1).max(12),
  academic_year: z.string().trim().min(4).max(20).default('2026-27'),
});

export const reviewExamFormSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  remarks: z.string().trim().max(300).optional().nullable(),
});
