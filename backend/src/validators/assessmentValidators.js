import { z } from 'zod';

const idStr = z.string().trim().min(4).max(64);

const questionSchema = z.object({
  id: z.string().trim().min(1).max(40),
  type: z.enum(['mcq', 'subjective']),
  prompt: z.string().trim().min(3).max(1200),
  options: z.array(z.string().trim().min(1).max(300)).min(2).max(6).optional(),
  correctOption: z.string().trim().max(300).optional(),
  marks: z.coerce.number().positive().max(100).default(5),
});

export const createAssessmentSchema = z.object({
  course_id: idStr,
  title: z.string().trim().min(3, 'Assessment title is required.').max(180),
  duration_min: z.coerce.number().int().min(2).max(240).default(20),
  strike_limit: z.coerce.number().int().min(1).max(10).default(3),
  randomize: z.boolean().default(true),
  is_published: z.boolean().default(true),
  question_bank_json: z.array(questionSchema).min(1, 'At least one question is required.'),
});

export const flagEventSchema = z.object({
  type: z.enum([
    'tab_switch',
    'window_blur',
    'fullscreen_exit',
    'copy_paste',
    'context_menu',
    'devtools_open',
  ]),
  details: z.string().trim().max(300).optional(),
  answers: z.record(z.string(), z.string()).optional(),
});

export const submitAssessmentSchema = z.object({
  answers: z.record(z.string(), z.string()).default({}),
});

export const gradeSubjectiveSchema = z.object({
  subjective_score: z.coerce.number().min(0).max(500),
});
