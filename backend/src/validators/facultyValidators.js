import { z } from 'zod';

const idParam = z.object({
  id: z.string().trim().min(1, 'Faculty ID is required.'),
});

export const listFacultySchema = {
  query: z
    .object({
      search: z.string().trim().max(100).optional(),
      department: z.string().trim().max(100).optional(),
      status: z.enum(['active', 'blocked']).optional(),
    })
    .strict(),
};

export const getFacultySchema = {
  params: idParam,
};

export const createFacultySchema = {
  body: z
    .object({
      name: z
        .string({ required_error: 'Faculty name is required.' })
        .trim()
        .min(2, 'Faculty name must be at least 2 characters.')
        .max(120),
      email: z
        .string({ required_error: 'Email address is required.' })
        .trim()
        .email('Enter a valid email address.')
        .transform((value) => value.toLowerCase()),
      password: z
        .string({ required_error: 'Initial password is required.' })
        .min(8, 'Password must be at least 8 characters.')
        .max(128),
      department: z
        .string({ required_error: 'Department is required.' })
        .trim()
        .min(2, 'Department is required.')
        .max(100),
      designation: z
        .string({ required_error: 'Designation is required.' })
        .trim()
        .min(2, 'Designation is required.')
        .max(100),
    })
    .strict(),
};

export const updateFacultySchema = {
  params: idParam,
  body: z
    .object({
      name: z.string().trim().min(2).max(120).optional(),
      email: z
        .string()
        .trim()
        .email('Enter a valid email address.')
        .transform((value) => value.toLowerCase())
        .optional(),
      department: z.string().trim().min(2).max(100).optional(),
      designation: z.string().trim().min(2).max(100).optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one field to update.',
    }),
};

export const deleteFacultySchema = {
  params: idParam,
};
