import { prisma } from '../config/prisma.js';
import { writeAuditLog } from './auditLogService.js';
import { ApiError } from '../utils/ApiError.js';

const VALID_ATTENDANCE = new Set(['present', 'absent', 'late', 'excused', 'entry', 'exit']);
const VALID_FEE_STATUS = new Set(['pending', 'partial', 'paid', 'overdue']);
const VALID_FINE_STATUS = new Set(['unpaid', 'paid', 'waived']);
const VALID_EXAM_FORM = new Set(['pending', 'approved', 'rejected']);

export const createAdminService = (db = prisma) => {
  const listAuditLogs = async (query = {}) => {
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const where = {};

    if (query.action) where.action = query.action;
    if (query.target_type) where.target_type = query.target_type;
    if (query.actor_user_id) where.actor_user_id = query.actor_user_id;
    if (query.search) {
      where.OR = [
        { action: { contains: query.search, mode: 'insensitive' } },
        { target_type: { contains: query.search, mode: 'insensitive' } },
        { target_id: { contains: query.search, mode: 'insensitive' } },
        { actor: { name: { contains: query.search, mode: 'insensitive' } } },
        { actor: { email: { contains: query.search, mode: 'insensitive' } } },
      ];
    }

    const [total, logs] = await Promise.all([
      db.auditLog.count({ where }),
      db.auditLog.findMany({
        where,
        include: {
          actor: { select: { id: true, name: true, email: true, role: true } },
        },
        orderBy: { created_at: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      logs,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  };

  const getSystemHealth = async () => {
    const started = Date.now();
    await db.$queryRaw`SELECT 1`;
    const dbLatencyMs = Date.now() - started;

    const [
      users,
      students,
      faculty,
      departments,
      courses,
      classes,
      devices,
      attendanceRecords,
      auditLogs,
      activeRefreshTokens,
    ] = await Promise.all([
      db.user.count(),
      db.student.count(),
      db.faculty.count(),
      db.department.count(),
      db.course.count(),
      db.classSection.count(),
      db.device.count(),
      db.attendance.count(),
      db.auditLog.count(),
      db.refreshToken.count({ where: { revoked_at: null, expires_at: { gt: new Date() } } }),
    ]);

    return {
      status: 'healthy',
      database: { connected: true, latencyMs: dbLatencyMs },
      uptimeSec: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      counts: {
        users,
        students,
        faculty,
        departments,
        courses,
        classes,
        devices,
        attendanceRecords,
        auditLogs,
        activeRefreshTokens,
      },
    };
  };

  const executeRecordOverride = async (actor, payload) => {
    const { target_type: targetType, target_id: targetId, new_value: newValue, reason } = payload;

    return db.$transaction(async (tx) => {
      let beforeState;
      let afterState;
      let entityModelName;

      if (targetType === 'attendance') {
        const status = String(newValue);
        if (!VALID_ATTENDANCE.has(status)) {
          throw ApiError.badRequest('Invalid attendance status value.');
        }
        const existing = await tx.attendance.findUnique({ where: { id: targetId } });
        if (!existing) throw ApiError.notFound('Attendance record not found.');
        beforeState = { status: existing.status, source: existing.source };
        const updated = await tx.attendance.update({
          where: { id: targetId },
          data: { status, marked_by: actor.id },
        });
        afterState = { status: updated.status, source: updated.source };
        entityModelName = 'Attendance';
      } else if (targetType === 'fee') {
        const status = String(newValue);
        if (!VALID_FEE_STATUS.has(status)) {
          throw ApiError.badRequest('Invalid fee status value.');
        }
        const existing = await tx.fee.findUnique({ where: { id: targetId } });
        if (!existing) throw ApiError.notFound('Fee record not found.');
        beforeState = {
          status: existing.status,
          paid_amount: Number(existing.paid_amount),
          total_amount: Number(existing.total_amount),
        };
        const updated = await tx.fee.update({
          where: { id: targetId },
          data: {
            status,
            ...(status === 'paid' ? { paid_amount: existing.total_amount } : {}),
          },
        });
        afterState = {
          status: updated.status,
          paid_amount: Number(updated.paid_amount),
          total_amount: Number(updated.total_amount),
        };
        entityModelName = 'Fee';
      } else if (targetType === 'fine') {
        const status = String(newValue);
        if (!VALID_FINE_STATUS.has(status)) {
          throw ApiError.badRequest('Invalid fine status value.');
        }
        const existing = await tx.fine.findUnique({ where: { id: targetId } });
        if (!existing) throw ApiError.notFound('Fine record not found.');
        beforeState = { status: existing.status, amount: Number(existing.amount) };
        const updated = await tx.fine.update({
          where: { id: targetId },
          data: { status },
        });
        afterState = { status: updated.status, amount: Number(updated.amount) };
        entityModelName = 'Fine';
      } else if (targetType === 'exam_form') {
        const status = String(newValue);
        if (!VALID_EXAM_FORM.has(status)) {
          throw ApiError.badRequest('Invalid exam form status value.');
        }
        const existing = await tx.examForm.findUnique({ where: { id: targetId } });
        if (!existing) throw ApiError.notFound('Exam form not found.');
        beforeState = { status: existing.status, remarks: existing.remarks };
        const updated = await tx.examForm.update({
          where: { id: targetId },
          data: {
            status,
            remarks: `[Admin override] ${reason}`,
            reviewed_by: actor.id,
            reviewed_at: new Date(),
          },
        });
        afterState = { status: updated.status, remarks: updated.remarks };
        entityModelName = 'ExamForm';
      } else if (targetType === 'result') {
        const marks = Number(newValue);
        if (Number.isNaN(marks) || marks < 0) {
          throw ApiError.badRequest('Result marks must be a non-negative number.');
        }
        const existing = await tx.result.findUnique({
          where: { id: targetId },
          include: { exam: { select: { max_marks: true, title: true } } },
        });
        if (!existing) throw ApiError.notFound('Result record not found.');
        if (marks > existing.exam.max_marks) {
          throw ApiError.badRequest(
            `Marks (${marks}) exceed exam maximum (${existing.exam.max_marks}).`,
          );
        }
        beforeState = { marks_obtained: existing.marks_obtained };
        const updated = await tx.result.update({
          where: { id: targetId },
          data: { marks_obtained: marks, graded_by: actor.id },
        });
        afterState = { marks_obtained: updated.marks_obtained };
        entityModelName = 'Result';
      }

      const auditEntry = await writeAuditLog({
        actorUserId: actor.id,
        action: 'RECORD_OVERRIDE',
        targetType: entityModelName,
        targetId,
        details: {
          override_type: targetType,
          before: beforeState,
          after: afterState,
          reason,
        },
        tx,
      });

      return {
        target_type: entityModelName,
        target_id: targetId,
        before: beforeState,
        after: afterState,
        reason,
        audit_log_id: auditEntry.id,
      };
    });
  };

  return {
    listAuditLogs,
    getSystemHealth,
    executeRecordOverride,
  };
};

export const adminService = createAdminService();
