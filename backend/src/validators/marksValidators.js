import { z } from 'zod';

const idStr = z.string().trim().min(4).max(64);

export const createExamSchema = z.object({
  course_id: idStr,
  type: z.enum(['class_test', 'assignment', 'sessional', 'end_sem']),
  title: z.string().trim().min(2, 'Exam title is required.').max(140),
  semester: z.coerce.number().int().min(1).max(12),
  max_marks: z.coerce.number().positive('Max marks must be positive.').max(1000),
});

export const marksQuerySchema = z.object({
  exam_id: idStr.optional(),
  course_id: idStr.optional(),
  student_id: idStr.optional(),
});

export const bulkMarksSchema = z.object({
  exam_id: idStr,
  entries: z
    .array(
      z.object({
        student_id: idStr.optional(),
        roll_no: z.string().trim().min(2).max(60).optional(),
        marks_obtained: z.coerce.number().min(0, 'Marks cannot be negative.'),
      }),
    )
    .min(1, 'Provide at least one student marks row.'),
});
