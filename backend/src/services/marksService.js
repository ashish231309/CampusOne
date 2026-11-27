import { prisma as defaultPrisma } from '../config/prisma.js';
import { emitToUser } from '../config/socket.js';
import { writeAuditLog } from './auditLogService.js';
import { ApiError } from '../utils/ApiError.js';
import { ROLES } from '../constants/roles.js';

export const createMarksService = ({ db = defaultPrisma, audit = writeAuditLog } = {}) => {
  const listExams = async (query, actor) => {
    const where = {};
    if (query.course_id) where.course_id = query.course_id;

    if (actor.role === ROLES.AUTHORITY && actor.department_scope && actor.department_scope !== 'ALL') {
      where.course = { department: { code: { equals: actor.department_scope, mode: 'insensitive' } } };
    } else if (actor.role === ROLES.FACULTY) {
      const fac = await db.faculty.findUnique({ where: { user_id: actor.id } });
      if (fac) {
        where.course = { department: { code: { equals: fac.department, mode: 'insensitive' } } };
      }
    }

    return db.exam.findMany({
      where,
      include: {
        course: { select: { id: true, code: true, name: true, department: { select: { code: true } } } },
        _count: { select: { results: true } },
      },
      orderBy: [{ semester: 'desc' }, { title: 'asc' }],
    });
  };

  const createExam = async (payload, actor) => {
    const course = await db.course.findUnique({
      where: { id: payload.course_id },
      include: { department: true },
    });
    if (!course) throw ApiError.notFound('Course not found.');

    return db.$transaction(async (tx) => {
      const exam = await tx.exam.create({
        data: {
          course_id: course.id,
          type: payload.type,
          title: payload.title,
          semester: payload.semester,
          max_marks: payload.max_marks,
        },
        include: {
          course: { select: { id: true, code: true, name: true } },
          _count: { select: { results: true } },
        },
      });

      await audit({
        actorUserId: actor.id,
        action: 'RESOURCE_CREATE',
        targetType: 'Exam',
        targetId: exam.id,
        details: { course_code: course.code, title: exam.title, max_marks: exam.max_marks },
        tx,
      });

      return exam;
    });
  };

  const listMarks = async (query, actor) => {
    const where = {};
    if (query.exam_id) where.exam_id = query.exam_id;
    if (query.course_id) where.exam = { course_id: query.course_id };

    if (actor.role === ROLES.STUDENT) {
      const own = await db.student.findUnique({ where: { user_id: actor.id } });
      if (!own) return [];
      if (query.student_id && query.student_id !== own.id) {
        throw ApiError.forbidden('Students may only view their own exam results.');
      }
      where.student_id = own.id;
    } else if (query.student_id) {
      where.student_id = query.student_id;
    }

    if (actor.role === ROLES.AUTHORITY && actor.department_scope && actor.department_scope !== 'ALL') {
      where.student = { department: { equals: actor.department_scope, mode: 'insensitive' } };
    }

    const results = await db.result.findMany({
      where,
      include: {
        student: { select: { id: true, roll_no: true, name: true, department: true, section: true } },
        exam: {
          include: {
            course: { select: { id: true, code: true, name: true } },
          },
        },
        grader: { select: { id: true, name: true } },
      },
      orderBy: { created_at: 'desc' },
    });

    return results.map((r) => ({
      ...r,
      percentage: r.exam.max_marks > 0 ? Math.round((r.marks_obtained / r.exam.max_marks) * 1000) / 10 : 0,
    }));
  };

  const upsertBulkMarks = async (payload, actor) => {
    const exam = await db.exam.findUnique({
      where: { id: payload.exam_id },
      include: { course: { include: { department: true } } },
    });
    if (!exam) throw ApiError.notFound('Exam not found.');

    const errors = [];
    const resolvedEntries = [];

    for (let i = 0; i < payload.entries.length; i += 1) {
      const row = payload.entries[i];
      if (row.marks_obtained > exam.max_marks) {
        errors.push(`Row ${i + 1}: marks (${row.marks_obtained}) exceed exam max_marks (${exam.max_marks}).`);
        continue;
      }

      let student = null;
      if (row.student_id) {
        student = await db.student.findUnique({ where: { id: row.student_id } });
      } else if (row.roll_no) {
        student = await db.student.findFirst({
          where: { roll_no: { equals: row.roll_no, mode: 'insensitive' } },
        });
      }

      if (!student) {
        errors.push(`Row ${i + 1}: student (${row.roll_no || row.student_id}) not found.`);
        continue;
      }

      resolvedEntries.push({ student, marks_obtained: row.marks_obtained });
    }

    if (errors.length > 0 && resolvedEntries.length === 0) {
      throw ApiError.unprocessable('No valid marks rows found.', { rows: errors.join(' ') });
    }

    const saved = await db.$transaction(async (tx) => {
      const results = [];
      for (const entry of resolvedEntries) {
        const upserted = await tx.result.upsert({
          where: { student_id_exam_id: { student_id: entry.student.id, exam_id: exam.id } },
          update: { marks_obtained: entry.marks_obtained, graded_by: actor.id },
          create: {
            student_id: entry.student.id,
            exam_id: exam.id,
            marks_obtained: entry.marks_obtained,
            graded_by: actor.id,
          },
        });
        results.push({ result: upserted, userId: entry.student.user_id });
      }

      await audit({
        actorUserId: actor.id,
        action: 'RESOURCE_UPDATE',
        targetType: 'MarksBulk',
        targetId: exam.id,
        details: { exam_title: exam.title, course_code: exam.course.code, saved_count: results.length, skipped: errors.length },
        tx,
      });

      return results;
    });

    for (const item of saved) {
      emitToUser(item.userId, 'marks:published', {
        exam_id: exam.id,
        exam_title: exam.title,
        course_code: exam.course.code,
        marks_obtained: item.result.marks_obtained,
        max_marks: exam.max_marks,
      });
    }

    return {
      exam: { id: exam.id, title: exam.title, max_marks: exam.max_marks },
      savedCount: saved.length,
      errors,
    };
  };

  return { listExams, createExam, listMarks, upsertBulkMarks };
};

export const marksService = createMarksService();
