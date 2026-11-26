import { prisma } from '../config/prisma.js';
import { ROLES } from '../constants/roles.js';
import { hasDepartmentAccess, isAllDepartmentScope } from '../middleware/rbac.js';
import { ApiError } from '../utils/ApiError.js';
import { writeAuditLog } from './auditLogService.js';

const departmentMatchesScope = (department, scope) => {
  if (!department || !scope) return false;
  const target = String(scope).trim().toUpperCase();
  return (
    String(department.code ?? '').trim().toUpperCase() === target ||
    String(department.name ?? '').trim().toUpperCase() === target
  );
};

const buildAuthorityCourseScopeWhere = (actor) => {
  if (actor.role !== ROLES.AUTHORITY || isAllDepartmentScope(actor)) {
    return {};
  }

  const scope = String(actor.department_scope ?? '').trim();
  return {
    department: {
      OR: [
        { code: { equals: scope, mode: 'insensitive' } },
        { name: { equals: scope, mode: 'insensitive' } },
      ],
    },
  };
};

export const createCourseService = ({ db = prisma, audit = writeAuditLog } = {}) => {
  const list = async (query = {}, actor) => {
    const filters = [];

    const scopeWhere = buildAuthorityCourseScopeWhere(actor);
    if (Object.keys(scopeWhere).length > 0) {
      filters.push(scopeWhere);
    }

    if (query.department_id) {
      filters.push({ department_id: query.department_id });
    }

    if (query.department) {
      filters.push({
        department: {
          OR: [
            { code: { equals: query.department, mode: 'insensitive' } },
            { name: { equals: query.department, mode: 'insensitive' } },
          ],
        },
      });
    }

    if (query.search) {
      filters.push({
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { code: { contains: query.search, mode: 'insensitive' } },
        ],
      });
    }

    return db.course.findMany({
      where: filters.length ? { AND: filters } : {},
      orderBy: { code: 'asc' },
      include: {
        department: true,
        _count: { select: { timetable_slots: true } },
      },
    });
  };

  const getById = async (id, actor) => {
    const course = await db.course.findUnique({
      where: { id },
      include: {
        department: true,
        _count: { select: { timetable_slots: true, exams: true, assessments: true } },
      },
    });

    if (!course) {
      throw ApiError.notFound('Course not found.');
    }

    if (
      actor.role === ROLES.AUTHORITY &&
      !isAllDepartmentScope(actor) &&
      !departmentMatchesScope(course.department, actor.department_scope)
    ) {
      throw ApiError.forbidden('This course belongs to a department outside your assigned scope.');
    }

    return course;
  };

  const create = async (payload, actor) =>
    db.$transaction(async (tx) => {
      const department = await tx.department.findUnique({
        where: { id: payload.department_id },
      });

      if (!department) {
        throw ApiError.badRequest('Selected department does not exist.', {
          department_id: 'Select a valid department.',
        });
      }

      const course = await tx.course.create({
        data: {
          name: payload.name,
          code: payload.code,
          department_id: payload.department_id,
          credits: payload.credits,
        },
        include: {
          department: true,
          _count: { select: { timetable_slots: true } },
        },
      });

      await audit({
        actorUserId: actor.id,
        action: 'COURSE_CREATE',
        targetType: 'Course',
        targetId: course.id,
        details: { code: course.code, name: course.name, department_id: course.department_id },
        tx,
      });

      return course;
    });

  const update = async (id, payload, actor) =>
    db.$transaction(async (tx) => {
      const existing = await tx.course.findUnique({ where: { id } });
      if (!existing) {
        throw ApiError.notFound('Course not found.');
      }

      if (payload.department_id) {
        const department = await tx.department.findUnique({
          where: { id: payload.department_id },
        });
        if (!department) {
          throw ApiError.badRequest('Selected department does not exist.', {
            department_id: 'Select a valid department.',
          });
        }
      }

      const updated = await tx.course.update({
        where: { id },
        data: payload,
        include: {
          department: true,
          _count: { select: { timetable_slots: true } },
        },
      });

      await audit({
        actorUserId: actor.id,
        action: 'COURSE_UPDATE',
        targetType: 'Course',
        targetId: updated.id,
        details: { before: { code: existing.code, name: existing.name }, after: payload },
        tx,
      });

      return updated;
    });

  const remove = async (id, actor) =>
    db.$transaction(async (tx) => {
      const existing = await tx.course.findUnique({
        where: { id },
        include: { department: true },
      });

      if (!existing) {
        throw ApiError.notFound('Course not found.');
      }

      if (actor.role === ROLES.AUTHORITY && !hasDepartmentAccess(actor, existing.department?.code)) {
        throw ApiError.forbidden('You cannot delete courses outside your department scope.');
      }

      await tx.course.delete({ where: { id } });

      await audit({
        actorUserId: actor.id,
        action: 'COURSE_DELETE',
        targetType: 'Course',
        targetId: existing.id,
        details: { code: existing.code, name: existing.name },
        tx,
      });

      return { id: existing.id };
    });

  return { list, getById, create, update, remove };
};

export const courseService = createCourseService();
