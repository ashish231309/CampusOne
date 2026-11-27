import { z } from 'zod';
import { ALL_ROLES, USER_STATUS } from '../constants/roles.js';

const idParam = z.object({
  id: z.string().trim().min(1, 'User ID is required.'),
});

const roleEnum = z.enum(ALL_ROLES);
const statusEnum = z.enum([USER_STATUS.ACTIVE, USER_STATUS.BLOCKED]);

export const listUsersSchema = {
  query: z
    .object({
      role: roleEnum.optional(),
      status: statusEnum.optional(),
      search: z.string().trim().max(120).optional(),
    })
    .strict(),
};

export const getUserSchema = {
  params: idParam,
};

export const createUserSchema = {
  body: z
    .object({
      name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(120),
      email: z
        .string()
        .trim()
        .email('Enter a valid email address.')
        .transform((v) => v.toLowerCase()),
      password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
      role: roleEnum,
      department_scope: z
        .string()
        .trim()
        .max(60)
        .transform((v) => (v ? v.toUpperCase() : null))
        .nullable()
        .optional(),
      status: statusEnum.optional(),
      // Optional linked profiles if created directly via Users console
      roll_no: z.string().trim().max(40).optional(),
      course: z.string().trim().max(100).optional(),
      department: z.string().trim().max(60).optional(),
      year: z.coerce.number().int().min(1).max(6).optional(),
      section: z.string().trim().max(20).optional(),
      designation: z.string().trim().max(100).optional(),
    })
    .strict(),
};

export const updateUserSchema = {
  params: idParam,
  body: z
    .object({
      name: z.string().trim().min(2).max(120).optional(),
      email: z
        .string()
        .trim()
        .email('Enter a valid email address.')
        .transform((v) => v.toLowerCase())
        .optional(),
      role: roleEnum.optional(),
      department_scope: z
        .string()
        .trim()
        .max(60)
        .transform((v) => (v ? v.toUpperCase() : null))
        .nullable()
        .optional(),
      status: statusEnum.optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one field to update.',
    }),
};

export const adminResetPasswordSchema = {
  params: idParam,
  body: z
    .object({
      newPassword: z
        .string({ required_error: 'Enter a new password.' })
        .min(8, 'New password must be at least 8 characters long.')
        .max(128, 'Password exceeds maximum allowed length.'),
    })
    .strict(),
};

export const deleteUserSchema = {
  params: idParam,
};
