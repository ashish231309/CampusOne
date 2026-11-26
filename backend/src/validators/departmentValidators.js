import { z } from 'zod';

const idParam = z.object({
  id: z.string().trim().min(1, 'Department ID is required.'),
});

export const listDepartmentsSchema = {
  query: z
    .object({
      search: z.string().trim().max(100).optional(),
    })
    .strict(),
};

export const getDepartmentSchema = {
  params: idParam,
};

export const createDepartmentSchema = {
  body: z
    .object({
      name: z
        .string({ required_error: 'Department name is required.' })
        .trim()
        .min(2, 'Department name must be at least 2 characters.')
        .max(120, 'Department name must be 120 characters or fewer.'),
      code: z
        .string({ required_error: 'Department code is required.' })
        .trim()
        .min(2, 'Department code must be at least 2 characters.')
        .max(16, 'Department code must be 16 characters or fewer.')
        .regex(/^[A-Za-z0-9_-]+$/, 'Department code may only contain letters, numbers, - or _.')
        .transform((value) => value.toUpperCase()),
    })
    .strict(),
};

export const updateDepartmentSchema = {
  params: idParam,
  body: z
    .object({
      name: z
        .string()
        .trim()
        .min(2, 'Department name must be at least 2 characters.')
        .max(120, 'Department name must be 120 characters or fewer.')
        .optional(),
      code: z
        .string()
        .trim()
        .min(2, 'Department code must be at least 2 characters.')
        .max(16, 'Department code must be 16 characters or fewer.')
        .regex(/^[A-Za-z0-9_-]+$/, 'Department code may only contain letters, numbers, - or _.')
        .transform((value) => value.toUpperCase())
        .optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one field to update.',
    }),
};

export const deleteDepartmentSchema = {
  params: idParam,
};
