import { prisma } from '../config/prisma.js';
import { emitToRoom, emitToUser } from '../config/socket.js';
import { ROLES, USER_STATUS } from '../constants/roles.js';
import { writeAuditLog } from './auditLogService.js';
import { ApiError } from '../utils/ApiError.js';

const hasDepartmentAccess = (actor, departmentCode) => {
  if (actor.role === ROLES.ADMIN) return true;
  if (actor.role === ROLES.AUTHORITY) {
    const scope = (actor.department_scope ?? '').trim().toUpperCase();
    if (!scope || scope === 'ALL') return true;
    return scope === String(departmentCode ?? '').trim().toUpperCase();
  }
  return false;
};

export const createDisciplinaryService = (db = prisma) => {
  const listDisciplinaryLogs = async (actor, query = {}) => {
    const where = {};
    if (query.action_type) where.action_type = query.action_type;
    if (query.student_id) where.student_id = query.student_id;

    if (actor.role === ROLES.STUDENT) {
      if (!actor.student_profile?.id) return [];
      where.student_id = actor.student_profile.id;
    } else if (actor.role === ROLES.AUTHORITY) {
      const scope = (actor.department_scope ?? '').trim().toUpperCase();
      if (scope && scope !== 'ALL') {
        where.student = { department: scope };
      } else if (query.department) {
        where.student = { department: query.department.trim().toUpperCase() };
      }
    } else if (actor.role === ROLES.ADMIN && query.department) {
      where.student = { department: query.department.trim().toUpperCase() };
    }

    const logs = await db.disciplinaryLog.findMany({
      where,
      include: {
        student: {
          select: {
            id: true,
            roll_no: true,
            name: true,
            department: true,
            year: true,
            section: true,
            user: { select: { id: true, email: true, status: true } },
          },
        },
        authority: {
          select: { id: true, name: true, email: true, role: true, department_scope: true },
        },
      },
      orderBy: { created_at: 'desc' },
      take: query.limit ?? 100,
    });

    return logs;
  };

  const applyDisciplinaryAction = async (actor, payload) => {
    const student = await db.student.findUnique({
      where: { id: payload.student_id },
      include: {
        user: { select: { id: true, name: true, email: true, status: true } },
      },
    });
    if (!student) {
      throw ApiError.notFound('Student not found.');
    }

    if (!hasDepartmentAccess(actor, student.department)) {
      throw ApiError.forbidden(
        `Department scope (${actor.department_scope}) does not permit disciplinary actions in ${student.department}.`,
      );
    }

    const previousUserStatus = student.user.status;
    let nextUserStatus = previousUserStatus;
    if (payload.action_type === 'block') {
      nextUserStatus = USER_STATUS.BLOCKED;
    } else if (payload.action_type === 'unblock') {
      nextUserStatus = USER_STATUS.ACTIVE;
    }

    const result = await db.$transaction(async (tx) => {
      if (nextUserStatus !== previousUserStatus) {
        await tx.user.update({
          where: { id: student.user_id },
          data: { status: nextUserStatus },
        });
      }

      if (payload.action_type === 'block') {
        await tx.refreshToken.updateMany({
          where: { user_id: student.user_id, revoked_at: null },
          data: { revoked_at: new Date() },
        });
      }

      const log = await tx.disciplinaryLog.create({
        data: {
          student_id: student.id,
          authority_id: actor.id,
          action_type: payload.action_type,
          reason: payload.reason,
        },
        include: {
          student: {
            select: {
              id: true,
              roll_no: true,
              name: true,
              department: true,
              year: true,
              section: true,
              user: { select: { id: true, email: true, status: true } },
            },
          },
          authority: {
            select: { id: true, name: true, email: true, role: true, department_scope: true },
          },
        },
      });

      await writeAuditLog({
        actorUserId: actor.id,
        action: 'DISCIPLINARY_ACTION',
        targetType: 'Student',
        targetId: student.id,
        details: {
          roll_no: student.roll_no,
          department: student.department,
          action_type: payload.action_type,
          reason: payload.reason,
          previous_user_status: previousUserStatus,
          new_user_status: nextUserStatus,
        },
        tx,
      });

      return log;
    });

    emitToUser(student.user_id, 'disciplinary:action', {
      id: result.id,
      action_type: result.action_type,
      reason: result.reason,
      user_status: nextUserStatus,
      created_at: result.created_at,
    });
    const broadcast = {
      id: result.id,
      student_name: student.name,
      roll_no: student.roll_no,
      department: student.department,
      action_type: result.action_type,
      authority_name: actor.name,
      created_at: result.created_at,
    };
    emitToRoom('role:admin', 'disciplinary:logged', broadcast);
    emitToRoom('role:authority', 'disciplinary:logged', broadcast);

    return result;
  };

  return {
    listDisciplinaryLogs,
    applyDisciplinaryAction,
  };
};

export const disciplinaryService = createDisciplinaryService();
