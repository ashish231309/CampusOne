import { prisma } from '../config/prisma.js';
import { ROLES, USER_STATUS } from '../constants/roles.js';
import {
  buildDepartmentScopeFilter,
  hasDepartmentAccess,
  isAllDepartmentScope,
} from '../middleware/rbac.js';
import { ApiError } from '../utils/ApiError.js';
import { hashPassword } from '../utils/password.js';
import { writeAuditLog } from './auditLogService.js';

const FACULTY_INCLUDE = {
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      created_at: true,
    },
  },
  _count: {
    select: {
      timetable_slots: true,
      assessments: true,
    },
  },
};

export const createFacultyService = ({ db = prisma, audit = writeAuditLog } = {}) => {
  const list = async (query = {}, actor) => {
    const filters = [];

    if (actor.role === ROLES.AUTHORITY) {
      const deptFilter = buildDepartmentScopeFilter(actor, 'department');
      if (Object.keys(deptFilter).length > 0) {
        filters.push(deptFilter);
      }
    }

    if (query.department) {
      filters.push({ department: { equals: query.department, mode: 'insensitive' } });
    }
    if (query.status) {
      filters.push({ user: { status: query.status } });
    }
    if (query.search) {
      filters.push({
        OR: [
          { department: { contains: query.search, mode: 'insensitive' } },
          { designation: { contains: query.search, mode: 'insensitive' } },
          { user: { name: { contains: query.search, mode: 'insensitive' } } },
          { user: { email: { contains: query.search, mode: 'insensitive' } } },
        ],
      });
    }

    return db.faculty.findMany({
      where: filters.length ? { AND: filters } : {},
      include: FACULTY_INCLUDE,
      orderBy: { user: { name: 'asc' } },
    });
  };

  const getById = async (id, actor) => {
    const faculty = await db.faculty.findUnique({
      where: { id },
      include: FACULTY_INCLUDE,
    });

    if (!faculty) {
      throw ApiError.notFound('Faculty record not found.');
    }

    if (
      actor.role === ROLES.AUTHORITY &&
      !isAllDepartmentScope(actor) &&
      !hasDepartmentAccess(actor, faculty.department)
    ) {
      throw ApiError.forbidden('This faculty member belongs to a department outside your scope.');
    }

    return faculty;
  };

  const create = async (payload, actor) => {
    const passwordHash = await hashPassword(payload.password);

    return db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: payload.name,
          email: payload.email,
          password_hash: passwordHash,
          role: ROLES.FACULTY,
          department_scope: null,
          status: USER_STATUS.ACTIVE,
        },
      });

      const faculty = await tx.faculty.create({
        data: {
          user_id: user.id,
          department: payload.department,
          designation: payload.designation,
        },
        include: FACULTY_INCLUDE,
      });

      await audit({
        actorUserId: actor.id,
        action: 'FACULTY_CREATE',
        targetType: 'Faculty',
        targetId: faculty.id,
        details: {
          name: user.name,
          email: user.email,
          department: faculty.department,
          designation: faculty.designation,
        },
        tx,
      });

      return faculty;
    });
  };

  const update = async (id, payload, actor) =>
    db.$transaction(async (tx) => {
      const existing = await tx.faculty.findUnique({
        where: { id },
        include: FACULTY_INCLUDE,
      });

      if (!existing) {
        throw ApiError.notFound('Faculty record not found.');
      }

      const { name, email, ...facultyFields } = payload;

      if (name !== undefined || email !== undefined) {
        await tx.user.update({
          where: { id: existing.user_id },
          data: {
            ...(name !== undefined ? { name } : {}),
            ...(email !== undefined ? { email } : {}),
          },
        });
      }

      const updated = await tx.faculty.update({
        where: { id },
        data: facultyFields,
        include: FACULTY_INCLUDE,
      });

      await audit({
        actorUserId: actor.id,
        action: 'FACULTY_UPDATE',
        targetType: 'Faculty',
        targetId: updated.id,
        details: { changes: payload },
        tx,
      });

      return updated;
    });

  const remove = async (id, actor) =>
    db.$transaction(async (tx) => {
      const existing = await tx.faculty.findUnique({
        where: { id },
        include: FACULTY_INCLUDE,
      });

      if (!existing) {
        throw ApiError.notFound('Faculty record not found.');
      }

      if ((existing._count?.timetable_slots ?? 0) > 0) {
        throw ApiError.conflict(
          'This faculty member is assigned to active timetable slots. Reassign those slots before deleting.',
        );
      }

      await tx.user.delete({ where: { id: existing.user_id } });

      await audit({
        actorUserId: actor.id,
        action: 'FACULTY_DELETE',
        targetType: 'Faculty',
        targetId: existing.id,
        details: { name: existing.user?.name, department: existing.department },
        tx,
      });

      return { id: existing.id };
    });

  return { list, getById, create, update, remove };
};

export const facultyService = createFacultyService();
