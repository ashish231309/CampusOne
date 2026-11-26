import { z } from 'zod';

const idParam = z.object({
  id: z.string().trim().min(1, 'Course ID is required.'),
});

export const listCoursesSchema = {
  query: z
    .object({
      department_id: z.string().trim().min(1).optional(),
      department: z.string().trim().max(100).optional(),
      search: z.string().trim().max(100).optional(),
    })
    .strict(),
};

export const getCourseSchema = {
  params: idParam,
};

export const createCourseSchema = {
  body: z
    .object({
      name: z
        .string({ required_error: 'Course name is required.' })
        .trim()
        .min(2, 'Course name must be at least 2 characters.')
        .max(150, 'Course name must be 150 characters or fewer.'),
      code: z
        .string({ required_error: 'Course code is required.' })
        .trim()
        .min(2, 'Course code must be at least 2 characters.')
        .max(24, 'Course code must be 24 characters or fewer.')
        .regex(/^[A-Za-z0-9_-]+$/, 'Course code may only contain letters, numbers, - or _.')
        .transform((value) => value.toUpperCase()),
      department_id: z
        .string({ required_error: 'Department is required.' })
        .trim()
        .min(1, 'Department is required.'),
      credits: z.coerce
        .number({ invalid_type_error: 'Credits must be a number.' })
        .int('Credits must be a whole number.')
        .min(1, 'Credits must be at least 1.')
        .max(12, 'Credits must be 12 or fewer.'),
    })
    .strict(),
};

export const updateCourseSchema = {
  params: idParam,
  body: z
    .object({
      name: z.string().trim().min(2).max(150).optional(),
      code: z
        .string()
        .trim()
        .min(2)
        .max(24)
        .regex(/^[A-Za-z0-9_-]+$/, 'Course code may only contain letters, numbers, - or _.')
        .transform((value) => value.toUpperCase())
        .optional(),
      department_id: z.string().trim().min(1).optional(),
      credits: z.coerce.number().int().min(1).max(12).optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one field to update.',
    }),
};

export const deleteCourseSchema = {
  params: idParam,
};
