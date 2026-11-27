import { z } from 'zod';
import {
  TIME_24H_REGEX,
  TIMETABLE_DAYS,
  timeToMinutes,
} from '../constants/timetable.js';

const idParam = z.object({
  id: z.string().trim().min(1, 'Timetable slot ID is required.'),
});

const daySchema = z.enum(TIMETABLE_DAYS, {
  errorMap: () => ({ message: `Day must be one of: ${TIMETABLE_DAYS.join(', ')}.` }),
});

const timeSchema = (label) =>
  z
    .string({ required_error: `${label} is required.` })
    .trim()
    .regex(TIME_24H_REGEX, `${label} must be in 24-hour HH:MM format (e.g. 09:00).`);

export const listTimetableSchema = {
  query: z
    .object({
      day: daySchema.optional(),
      course_id: z.string().trim().min(1).optional(),
      faculty_id: z.string().trim().min(1).optional(),
      room: z.string().trim().max(50).optional(),
      section: z.string().trim().max(20).optional(),
      department: z.string().trim().max(100).optional(),
      class_id: z.string().trim().min(1).optional(),
    })
    .strict(),
};

export const getTimetableSchema = {
  params: idParam,
};

export const createTimetableSchema = {
  body: z
    .object({
      course_id: z
        .string({ required_error: 'Course is required.' })
        .trim()
        .min(1, 'Course is required.'),
      faculty_id: z
        .string({ required_error: 'Faculty member is required.' })
        .trim()
        .min(1, 'Faculty member is required.'),
      class_id: z.string().trim().min(1).optional().nullable(),
      room: z
        .string({ required_error: 'Room number is required.' })
        .trim()
        .min(1, 'Room number is required.')
        .max(50, 'Room number must be 50 characters or fewer.'),
      day: daySchema,
      start_time: timeSchema('Start time'),
      end_time: timeSchema('End time'),
      section: z
        .string({ required_error: 'Section is required.' })
        .trim()
        .min(1, 'Section is required.')
        .max(20, 'Section must be 20 characters or fewer.')
        .transform((value) => value.toUpperCase()),
    })
    .strict()
    .superRefine((data, ctx) => {
      const start = timeToMinutes(data.start_time);
      const end = timeToMinutes(data.end_time);
      if (start !== null && end !== null && end <= start) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['end_time'],
          message: 'End time must be later than start time.',
        });
      }
    }),
};

export const updateTimetableSchema = {
  params: idParam,
  body: z
    .object({
      course_id: z.string().trim().min(1).optional(),
      faculty_id: z.string().trim().min(1).optional(),
      class_id: z.string().trim().min(1).optional().nullable(),
      room: z.string().trim().min(1).max(50).optional(),
      day: daySchema.optional(),
      start_time: timeSchema('Start time').optional(),
      end_time: timeSchema('End time').optional(),
      section: z
        .string()
        .trim()
        .min(1)
        .max(20)
        .transform((value) => value.toUpperCase())
        .optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one field to update.',
    })
    .superRefine((data, ctx) => {
      if (data.start_time && data.end_time) {
        const start = timeToMinutes(data.start_time);
        const end = timeToMinutes(data.end_time);
        if (start !== null && end !== null && end <= start) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['end_time'],
            message: 'End time must be later than start time.',
          });
        }
      }
    }),
};

export const deleteTimetableSchema = {
  params: idParam,
};
