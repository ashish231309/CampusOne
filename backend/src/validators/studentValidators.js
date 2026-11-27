import { z } from 'zod';

const idParam = z.object({
  id: z.string().trim().min(1, 'Student ID is required.'),
});

const contactInfoSchema = z
  .object({
    phone: z.string().trim().max(30).optional(),
    address: z.string().trim().max(250).optional(),
    guardian_name: z.string().trim().max(120).optional(),
    guardian_phone: z.string().trim().max(30).optional(),
    photo_url: z.string().trim().max(500).optional(),
  })
  .strict()
  .optional()
  .nullable();

export const listStudentsSchema = {
  query: z
    .object({
      search: z.string().trim().max(100).optional(),
      department: z.string().trim().max(100).optional(),
      course: z.string().trim().max(100).optional(),
      section: z.string().trim().max(20).optional(),
      class_id: z.string().trim().min(1).optional(),
      year: z.coerce.number().int().min(1).max(6).optional(),
      status: z.enum(['active', 'blocked']).optional(),
      sortBy: z.enum(['name', 'roll_no', 'year', 'department', 'course']).optional(),
      sortOrder: z.enum(['asc', 'desc']).optional(),
      page: z.coerce.number().int().min(1).optional(),
      limit: z.coerce.number().int().min(1).max(100).optional(),
    })
    .strict(),
};

export const updateSelfStudentSchema = {
  body: z
    .object({
      name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(120).optional(),
      contact_info: contactInfoSchema,
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one profile field to update.',
    }),
};

export const getStudentSchema = {
  params: idParam,
};

export const createStudentSchema = {
  body: z
    .object({
      name: z
        .string({ required_error: 'Student name is required.' })
        .trim()
        .min(2, 'Student name must be at least 2 characters.')
        .max(120, 'Student name must be 120 characters or fewer.'),
      email: z
        .string({ required_error: 'Email address is required.' })
        .trim()
        .email('Enter a valid email address.')
        .transform((value) => value.toLowerCase()),
      password: z
        .string({ required_error: 'Initial password is required.' })
        .min(8, 'Password must be at least 8 characters.')
        .max(128, 'Password must be 128 characters or fewer.'),
      roll_no: z
        .string({ required_error: 'Roll number is required.' })
        .trim()
        .min(2, 'Roll number must be at least 2 characters.')
        .max(40, 'Roll number must be 40 characters or fewer.')
        .transform((value) => value.toUpperCase()),
      year: z.coerce
        .number({ invalid_type_error: 'Year must be a number.' })
        .int('Year must be a whole number.')
        .min(1, 'Year must be between 1 and 6.')
        .max(6, 'Year must be between 1 and 6.'),
      course: z
        .string({ required_error: 'Course is required.' })
        .trim()
        .min(2, 'Course must be at least 2 characters.')
        .max(100),
      section: z
        .string({ required_error: 'Section is required.' })
        .trim()
        .min(1, 'Section is required.')
        .max(20)
        .transform((value) => value.toUpperCase()),
      department: z
        .string({ required_error: 'Department is required.' })
        .trim()
        .min(2, 'Department is required.')
        .max(100),
      class_id: z.string().trim().min(1).optional().nullable(),
      contact_info: contactInfoSchema,
      fingerprint_template_ref: z.string().trim().max(255).optional().nullable(),
    })
    .strict(),
};

export const updateStudentSchema = {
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
      roll_no: z
        .string()
        .trim()
        .min(2)
        .max(40)
        .transform((value) => value.toUpperCase())
        .optional(),
      year: z.coerce.number().int().min(1).max(6).optional(),
      course: z.string().trim().min(2).max(100).optional(),
      section: z
        .string()
        .trim()
        .min(1)
        .max(20)
        .transform((value) => value.toUpperCase())
        .optional(),
      department: z.string().trim().min(2).max(100).optional(),
      class_id: z.string().trim().min(1).optional().nullable(),
      contact_info: contactInfoSchema,
      fingerprint_template_ref: z.string().trim().max(255).optional().nullable(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one field to update.',
    }),
};

export const deleteStudentSchema = {
  params: idParam,
};
