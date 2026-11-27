import { z } from 'zod';

const clientTypeSchema = z.enum(['web', 'mobile']).optional();

export const loginSchema = {
  body: z
    .object({
      email: z
        .string({ required_error: 'Enter your email address.' })
        .trim()
        .min(1, 'Enter your email address.')
        .email('Enter a valid email address.')
        .transform((value) => value.toLowerCase()),
      password: z
        .string({ required_error: 'Enter your password.' })
        .min(1, 'Enter your password.')
        .max(128, 'Password exceeds maximum allowed length.'),
      clientType: clientTypeSchema,
    })
    .strict(),
};

export const refreshSchema = {
  body: z
    .object({
      refreshToken: z.string().trim().min(1, 'Refresh token cannot be empty.').optional(),
      clientType: clientTypeSchema,
    })
    .strict()
    .optional(),
};

export const logoutSchema = {
  body: z
    .object({
      refreshToken: z.string().trim().min(1).optional(),
    })
    .strict()
    .optional(),
};

export const meSchema = {
  query: z.object({}).strict(),
};

export const changePasswordSchema = {
  body: z
    .object({
      currentPassword: z
        .string({ required_error: 'Enter your current password.' })
        .min(1, 'Enter your current password.')
        .max(128, 'Password exceeds maximum allowed length.'),
      newPassword: z
        .string({ required_error: 'Enter a new password.' })
        .min(8, 'New password must be at least 8 characters long.')
        .max(128, 'Password exceeds maximum allowed length.'),
    })
    .strict()
    .refine((data) => data.currentPassword !== data.newPassword, {
      path: ['newPassword'],
      message: 'New password must be different from your current password.',
    }),
};
