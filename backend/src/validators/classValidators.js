import { z } from 'zod';

const idParam = z.object({
  id: z.string().trim().min(1, 'Class ID is required.'),
});

export const listClassesSchema = {
  query: z
    .object({
      department_id: z.string().trim().min(1).optional(),
      department: z.string().trim().max(60).optional(),
      year: z.coerce.number().int().min(1).max(6).optional(),
      search: z.string().trim().max(120).optional(),
    })
    .strict(),
};

export const getClassSchema = {
  params: idParam,
};

export const createClassSchema = {
  body: z
    .object({
      name: z.string().trim().min(2).max(140).optional(),
      department_id: z.string({ required_error: 'Select a department.' }).trim().min(1),
      program: z
        .string({ required_error: 'Enter the program or course branch (e.g. B.Tech CSE).' })
        .trim()
        .min(2, 'Program must be at least 2 characters.')
        .max(100),
      year: z.coerce
        .number({ invalid_type_error: 'Year must be a number between 1 and 6.' })
        .int()
        .min(1)
        .max(6),
      section: z
        .string({ required_error: 'Enter a section (e.g. A).' })
        .trim()
        .min(1)
        .max(20)
        .transform((v) => v.toUpperCase()),
      room: z.string().trim().max(40).nullable().optional(),
      academic_year: z.string().trim().max(20).optional(),
    })
    .strict(),
};

export const updateClassSchema = {
  params: idParam,
  body: z
    .object({
      name: z.string().trim().min(2).max(140).optional(),
      department_id: z.string().trim().min(1).optional(),
      program: z.string().trim().min(2).max(100).optional(),
      year: z.coerce.number().int().min(1).max(6).optional(),
      section: z
        .string()
        .trim()
        .min(1)
        .max(20)
        .transform((v) => v.toUpperCase())
        .optional(),
      room: z.string().trim().max(40).nullable().optional(),
      academic_year: z.string().trim().max(20).optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one field to update.',
    }),
};

export const deleteClassSchema = {
  params: idParam,
};
