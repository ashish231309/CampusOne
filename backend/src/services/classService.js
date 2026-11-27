import { prisma } from '../config/prisma.js';
import { ROLES } from '../constants/roles.js';
import { isAllDepartmentScope } from '../middleware/rbac.js';
import { ApiError } from '../utils/ApiError.js';
import { writeAuditLog } from './auditLogService.js';

const CLASS_INCLUDE = {
  department: { select: { id: true, name: true, code: true } },
  _count: { select: { students: true, timetable_slots: true } },
};

const departmentMatchesScope = (department, scope) => {
  if (!department || !scope) return false;
  const target = String(scope).trim().toUpperCase();
  return (
    String(department.code ?? '').trim().toUpperCase() === target ||
    String(department.name ?? '').trim().toUpperCase() === target
  );
};

const assertAuthorityScope = (actor, department) => {
  if (actor.role !== ROLES.AUTHORITY || isAllDepartmentScope(actor)) return;
  if (!departmentMatchesScope(department, actor.department_scope)) {
    throw ApiError.forbidden('You can only manage classes inside your assigned department scope.');
  }
};

export const createClassService = ({ db = prisma, audit = writeAuditLog } = {}) => {
  const list = async (query = {}, actor) => {
    const filters = [];

    if (actor.role === ROLES.AUTHORITY && !isAllDepartmentScope(actor)) {
      const scope = String(actor.department_scope ?? '').trim();
      filters.push({
        department: {
          OR: [
            { code: { equals: scope, mode: 'insensitive' } },
            { name: { equals: scope, mode: 'insensitive' } },
          ],
        },
      });
    } else if (actor.role === ROLES.STUDENT && actor.student_profile) {
      if (actor.student_profile.class_id) {
        filters.push({ id: actor.student_profile.class_id });
      } else {
        filters.push({
          department: { code: { equals: actor.student_profile.department, mode: 'insensitive' } },
          section: { equals: actor.student_profile.section, mode: 'insensitive' },
          year: actor.student_profile.year,
        });
      }
    }

    if (query.department_id) filters.push({ department_id: query.department_id });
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
    if (query.year !== undefined) filters.push({ year: query.year });
    if (query.search) {
      filters.push({
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { program: { contains: query.search, mode: 'insensitive' } },
          { section: { contains: query.search, mode: 'insensitive' } },
          { room: { contains: query.search, mode: 'insensitive' } },
        ],
      });
    }

    return db.classSection.findMany({
      where: filters.length ? { AND: filters } : {},
      include: CLASS_INCLUDE,
      orderBy: [{ year: 'asc' }, { program: 'asc' }, { section: 'asc' }],
    });
  };

  const getById = async (id, actor) => {
    const record = await db.classSection.findUnique({
      where: { id },
      include: {
        ...CLASS_INCLUDE,
        students: {
          include: { user: { select: { id: true, name: true, email: true, status: true } } },
          orderBy: { roll_no: 'asc' },
        },
      },
    });
    if (!record) throw ApiError.notFound('Class not found.');
    assertAuthorityScope(actor, record.department);
    return record;
  };

  const create = async (payload, actor) => {
    const department = await db.department.findUnique({ where: { id: payload.department_id } });
    if (!department) {
      throw ApiError.badRequest('Selected department does not exist.', {
        department_id: 'Select a valid department.',
      });
    }

    assertAuthorityScope(actor, department);

    const computedName =
      payload.name?.trim() || `${payload.program} — Year ${payload.year} · Sec ${payload.section}`;

    return db.$transaction(async (tx) => {
      const created = await tx.classSection.create({
        data: {
          name: computedName,
          department_id: department.id,
          program: payload.program,
          year: payload.year,
          section: payload.section,
          room: payload.room ?? null,
          academic_year: payload.academic_year || '2026-27',
        },
        include: CLASS_INCLUDE,
      });

      await audit({
        tx,
        actorUserId: actor.id,
        action: 'CLASS_CREATE',
        targetType: 'ClassSection',
        targetId: created.id,
        details: {
          name: created.name,
          department: department.code,
          program: created.program,
          year: created.year,
          section: created.section,
        },
      });

      return created;
    });
  };

  const update = async (id, payload, actor) => {
    const existing = await db.classSection.findUnique({
      where: { id },
      include: { department: true },
    });
    if (!existing) throw ApiError.notFound('Class not found.');

    assertAuthorityScope(actor, existing.department);

    let targetDept = existing.department;
    if (payload.department_id && payload.department_id !== existing.department_id) {
      targetDept = await db.department.findUnique({ where: { id: payload.department_id } });
      if (!targetDept) {
        throw ApiError.badRequest('Selected department does not exist.', {
          department_id: 'Select a valid department.',
        });
      }
      assertAuthorityScope(actor, targetDept);
    }

    const nextProgram = payload.program ?? existing.program;
    const nextYear = payload.year ?? existing.year;
    const nextSection = payload.section ?? existing.section;
    const nextName =
      payload.name?.trim() || `${nextProgram} — Year ${nextYear} · Sec ${nextSection}`;

    return db.$transaction(async (tx) => {
      const updated = await tx.classSection.update({
        where: { id },
        data: {
          name: nextName,
          department_id: targetDept.id,
          program: nextProgram,
          year: nextYear,
          section: nextSection,
          ...(payload.room !== undefined ? { room: payload.room } : {}),
          ...(payload.academic_year !== undefined ? { academic_year: payload.academic_year } : {}),
        },
        include: CLASS_INCLUDE,
      });

      await audit({
        tx,
        actorUserId: actor.id,
        action: 'CLASS_UPDATE',
        targetType: 'ClassSection',
        targetId: id,
        details: { name: updated.name, department: targetDept.code },
      });

      return updated;
    });
  };

  const remove = async (id, actor) => {
    const existing = await db.classSection.findUnique({
      where: { id },
      include: { department: true },
    });
    if (!existing) throw ApiError.notFound('Class not found.');

    assertAuthorityScope(actor, existing.department);

    await db.$transaction(async (tx) => {
      await tx.classSection.delete({ where: { id } });
      await audit({
        tx,
        actorUserId: actor.id,
        action: 'CLASS_DELETE',
        targetType: 'ClassSection',
        targetId: id,
        details: { name: existing.name, department: existing.department.code },
      });
    });

    return { id, deleted: true };
  };

  return { list, getById, create, update, remove };
};

export const classService = createClassService();
