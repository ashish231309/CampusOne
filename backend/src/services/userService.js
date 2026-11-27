import { prisma } from '../config/prisma.js';
import { ROLES, USER_STATUS } from '../constants/roles.js';
import { ApiError } from '../utils/ApiError.js';
import { hashPassword } from '../utils/password.js';
import { writeAuditLog } from './auditLogService.js';

const USER_PUBLIC_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  department_scope: true,
  status: true,
  created_at: true,
  updated_at: true,
  student_profile: {
    select: {
      id: true,
      roll_no: true,
      year: true,
      course: true,
      section: true,
      department: true,
      class_id: true,
    },
  },
  faculty_profile: {
    select: {
      id: true,
      department: true,
      designation: true,
    },
  },
};

export const createUserService = ({ db = prisma, audit = writeAuditLog } = {}) => {
  const list = async (query = {}) => {
    const filters = [];
    if (query.role) filters.push({ role: query.role });
    if (query.status) filters.push({ status: query.status });
    if (query.search) {
      filters.push({
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { email: { contains: query.search, mode: 'insensitive' } },
          { department_scope: { contains: query.search, mode: 'insensitive' } },
        ],
      });
    }

    return db.user.findMany({
      where: filters.length ? { AND: filters } : {},
      select: USER_PUBLIC_SELECT,
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
    });
  };

  const getById = async (id) => {
    const user = await db.user.findUnique({
      where: { id },
      select: USER_PUBLIC_SELECT,
    });
    if (!user) throw ApiError.notFound('User not found.');
    return user;
  };

  const create = async (payload, actor) => {
    const passwordHash = await hashPassword(payload.password);

    return db.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          name: payload.name,
          email: payload.email,
          password_hash: passwordHash,
          role: payload.role,
          department_scope:
            payload.role === ROLES.AUTHORITY
              ? payload.department_scope || 'ALL'
              : payload.department_scope ?? null,
          status: payload.status ?? USER_STATUS.ACTIVE,
        },
        select: USER_PUBLIC_SELECT,
      });

      if (payload.role === ROLES.FACULTY && payload.department) {
        await tx.faculty.create({
          data: {
            user_id: created.id,
            department: payload.department.toUpperCase(),
            designation: payload.designation || 'Assistant Professor',
          },
        });
      }

      if (payload.role === ROLES.STUDENT && payload.roll_no) {
        await tx.student.create({
          data: {
            user_id: created.id,
            roll_no: payload.roll_no.toUpperCase(),
            name: payload.name,
            course: payload.course || 'B.Tech CSE',
            department: (payload.department || 'CSE').toUpperCase(),
            year: payload.year ?? 1,
            section: (payload.section || 'A').toUpperCase(),
          },
        });
      }

      const hydrated = await tx.user.findUnique({
        where: { id: created.id },
        select: USER_PUBLIC_SELECT,
      });

      await audit({
        tx,
        actorUserId: actor.id,
        action: 'ADMIN_USER_CREATE',
        targetType: 'User',
        targetId: created.id,
        details: {
          email: created.email,
          role: created.role,
          department_scope: created.department_scope,
        },
      });

      return hydrated;
    });
  };

  const update = async (id, payload, actor) => {
    const existing = await db.user.findUnique({ where: { id } });
    if (!existing) throw ApiError.notFound('User not found.');

    if (id === actor.id && payload.status === USER_STATUS.BLOCKED) {
      throw ApiError.badRequest('You cannot block your own administrator account.');
    }

    return db.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id },
        data: {
          ...(payload.name !== undefined ? { name: payload.name } : {}),
          ...(payload.email !== undefined ? { email: payload.email } : {}),
          ...(payload.role !== undefined ? { role: payload.role } : {}),
          ...(payload.department_scope !== undefined
            ? { department_scope: payload.department_scope }
            : {}),
          ...(payload.status !== undefined ? { status: payload.status } : {}),
        },
        select: USER_PUBLIC_SELECT,
      });

      if (payload.status === USER_STATUS.BLOCKED) {
        await tx.refreshToken.updateMany({
          where: { user_id: id, revoked_at: null },
          data: { revoked_at: new Date() },
        });
      }

      await audit({
        tx,
        actorUserId: actor.id,
        action: 'ADMIN_USER_UPDATE',
        targetType: 'User',
        targetId: id,
        details: {
          before: {
            role: existing.role,
            status: existing.status,
            department_scope: existing.department_scope,
          },
          after: {
            role: updated.role,
            status: updated.status,
            department_scope: updated.department_scope,
          },
        },
      });

      return updated;
    });
  };

  /**
   * Strictly Admin-only password reset. Can change the password of ANY user
   * role (student, faculty, authority, admin) including the admin's own account.
   */
  const resetPassword = async (id, { newPassword }, actor) => {
    const existing = await db.user.findUnique({
      where: { id },
      select: { id: true, email: true, role: true, name: true },
    });
    if (!existing) throw ApiError.notFound('User not found.');

    const nextHash = await hashPassword(newPassword);

    await db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: { password_hash: nextHash },
      });

      await tx.refreshToken.updateMany({
        where: { user_id: id, revoked_at: null },
        data: { revoked_at: new Date() },
      });

      await audit({
        tx,
        actorUserId: actor.id,
        action: 'ADMIN_PASSWORD_RESET',
        targetType: 'User',
        targetId: id,
        details: {
          targetEmail: existing.email,
          targetRole: existing.role,
          selfReset: actor.id === id,
        },
      });
    });

    return {
      id: existing.id,
      email: existing.email,
      message: `Password updated for ${existing.name}.`,
    };
  };

  const remove = async (id, actor) => {
    if (id === actor.id) {
      throw ApiError.badRequest('You cannot delete your own administrator account.');
    }

    const existing = await db.user.findUnique({ where: { id } });
    if (!existing) throw ApiError.notFound('User not found.');

    await db.$transaction(async (tx) => {
      await tx.user.delete({ where: { id } });
      await audit({
        tx,
        actorUserId: actor.id,
        action: 'ADMIN_USER_DELETE',
        targetType: 'User',
        targetId: id,
        details: { email: existing.email, role: existing.role },
      });
    });

    return { id, deleted: true };
  };

  return { list, getById, create, update, resetPassword, remove };
};

export const userService = createUserService();
