import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { writeAuditLog } from './auditLogService.js';

export const createDepartmentService = ({ db = prisma, audit = writeAuditLog } = {}) => {
  const list = async ({ search } = {}) => {
    const where = search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { code: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {};

    return db.department.findMany({
      where,
      orderBy: { name: 'asc' },
      include: {
        _count: { select: { courses: true } },
      },
    });
  };

  const getById = async (id) => {
    const department = await db.department.findUnique({
      where: { id },
      include: {
        courses: { orderBy: { code: 'asc' } },
        _count: { select: { courses: true } },
      },
    });

    if (!department) {
      throw ApiError.notFound('Department not found.');
    }

    return department;
  };

  const create = async (payload, actor) =>
    db.$transaction(async (tx) => {
      const department = await tx.department.create({
        data: {
          name: payload.name,
          code: payload.code,
        },
        include: {
          _count: { select: { courses: true } },
        },
      });

      await audit({
        actorUserId: actor.id,
        action: 'DEPARTMENT_CREATE',
        targetType: 'Department',
        targetId: department.id,
        details: { name: department.name, code: department.code },
        tx,
      });

      return department;
    });

  const update = async (id, payload, actor) =>
    db.$transaction(async (tx) => {
      const existing = await tx.department.findUnique({ where: { id } });
      if (!existing) {
        throw ApiError.notFound('Department not found.');
      }

      const updated = await tx.department.update({
        where: { id },
        data: payload,
        include: {
          _count: { select: { courses: true } },
        },
      });

      await audit({
        actorUserId: actor.id,
        action: 'DEPARTMENT_UPDATE',
        targetType: 'Department',
        targetId: updated.id,
        details: { before: { name: existing.name, code: existing.code }, after: payload },
        tx,
      });

      return updated;
    });

  const remove = async (id, actor) =>
    db.$transaction(async (tx) => {
      const existing = await tx.department.findUnique({
        where: { id },
        include: { _count: { select: { courses: true } } },
      });

      if (!existing) {
        throw ApiError.notFound('Department not found.');
      }

      if ((existing._count?.courses ?? 0) > 0) {
        throw ApiError.conflict(
          'This department still has courses assigned to it. Reassign or remove those courses first.',
        );
      }

      await tx.department.delete({ where: { id } });

      await audit({
        actorUserId: actor.id,
        action: 'DEPARTMENT_DELETE',
        targetType: 'Department',
        targetId: existing.id,
        details: { name: existing.name, code: existing.code },
        tx,
      });

      return { id: existing.id };
    });

  return { list, getById, create, update, remove };
};

export const departmentService = createDepartmentService();
