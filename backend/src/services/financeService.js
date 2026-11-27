import { prisma as defaultPrisma } from '../config/prisma.js';
import { emitToUser } from '../config/socket.js';
import { writeAuditLog } from './auditLogService.js';
import { ApiError } from '../utils/ApiError.js';
import { ROLES } from '../constants/roles.js';

const computeFeeStatus = (total, paid, dueDate) => {
  if (paid >= total) return 'paid';
  if (new Date(dueDate) < new Date()) return 'overdue';
  if (paid > 0) return 'partial';
  return 'pending';
};

export const createFinanceService = ({ db = defaultPrisma, audit = writeAuditLog } = {}) => {
  const buildStudentScopeWhere = async (query, actor) => {
    const where = {};

    if (actor.role === ROLES.STUDENT) {
      const own = await db.student.findUnique({ where: { user_id: actor.id } });
      if (!own) return { empty: true, where };
      where.student_id = own.id;
      return { empty: false, where };
    }

    if (query.student_id) {
      where.student_id = query.student_id;
    }

    const studentFilter = {};
    if (actor.role === ROLES.AUTHORITY && actor.department_scope && actor.department_scope !== 'ALL') {
      studentFilter.department = { equals: actor.department_scope, mode: 'insensitive' };
    } else if (query.department) {
      studentFilter.department = { equals: query.department, mode: 'insensitive' };
    }

    if (Object.keys(studentFilter).length > 0) {
      where.student = studentFilter;
    }

    return { empty: false, where };
  };

  const assertStudentWithinScope = async (studentId, actor) => {
    const student = await db.student.findUnique({ where: { id: studentId } });
    if (!student) throw ApiError.notFound('Student not found.');
    if (
      actor.role === ROLES.AUTHORITY &&
      actor.department_scope &&
      actor.department_scope !== 'ALL' &&
      student.department.toUpperCase() !== actor.department_scope.toUpperCase()
    ) {
      throw ApiError.forbidden('Student is outside your department scope.');
    }
    return student;
  };

  // ---------------- FEES ----------------
  const listFees = async (query, actor) => {
    const { empty, where } = await buildStudentScopeWhere(query, actor);
    if (empty) {
      return { fees: [], summary: { totalAmount: 0, paidAmount: 0, pendingAmount: 0, overdueCount: 0 } };
    }
    if (query.status) where.status = query.status;

    const fees = await db.fee.findMany({
      where,
      include: {
        student: {
          select: { id: true, roll_no: true, name: true, department: true, course: true, section: true },
        },
        payments: { orderBy: { paid_at: 'desc' } },
      },
      orderBy: { due_date: 'asc' },
    });

    const formatted = fees.map((f) => {
      const total = Number(f.total_amount);
      const paid = Number(f.paid_amount);
      return {
        ...f,
        total_amount: total,
        paid_amount: paid,
        pending_amount: Math.max(0, total - paid),
        payments: f.payments.map((p) => ({ ...p, amount: Number(p.amount) })),
      };
    });

    const summary = formatted.reduce(
      (acc, f) => {
        acc.totalAmount += f.total_amount;
        acc.paidAmount += f.paid_amount;
        acc.pendingAmount += f.pending_amount;
        if (f.status === 'overdue') acc.overdueCount += 1;
        return acc;
      },
      { totalAmount: 0, paidAmount: 0, pendingAmount: 0, overdueCount: 0 },
    );

    return { fees: formatted, summary };
  };

  const createFee = async (payload, actor) => {
    const student = await assertStudentWithinScope(payload.student_id, actor);
    const dueDate = new Date(payload.due_date);
    const status = computeFeeStatus(payload.total_amount, payload.paid_amount ?? 0, dueDate);

    const fee = await db.$transaction(async (tx) => {
      const created = await tx.fee.create({
        data: {
          student_id: student.id,
          label: payload.label,
          total_amount: payload.total_amount,
          paid_amount: payload.paid_amount ?? 0,
          due_date: dueDate,
          status,
        },
        include: {
          student: { select: { id: true, roll_no: true, name: true, department: true } },
          payments: true,
        },
      });

      await audit({
        actorUserId: actor.id,
        action: "RESOURCE_CREATE",
        targetType: 'Fee',
        targetId: created.id,
        details: { student_roll: student.roll_no, total_amount: payload.total_amount, label: payload.label },
        tx,
      });

      return created;
    });

    return { ...fee, total_amount: Number(fee.total_amount), paid_amount: Number(fee.paid_amount) };
  };

  const recordPayment = async (feeId, payload, actor) => {
    const existing = await db.fee.findUnique({ where: { id: feeId }, include: { student: true } });
    if (!existing) throw ApiError.notFound('Fee record not found.');
    await assertStudentWithinScope(existing.student_id, actor);

    const newPaid = Math.min(Number(existing.total_amount), Number(existing.paid_amount) + payload.amount);
    const newStatus = computeFeeStatus(Number(existing.total_amount), newPaid, existing.due_date);

    const updated = await db.$transaction(async (tx) => {
      await tx.feePayment.create({
        data: {
          fee_id: existing.id,
          amount: payload.amount,
          method: payload.method,
          reference_no: payload.reference_no || `RCPT-${Date.now()}`,
          recorded_by: actor.id,
        },
      });

      const fee = await tx.fee.update({
        where: { id: existing.id },
        data: { paid_amount: newPaid, status: newStatus },
        include: {
          student: { select: { id: true, user_id: true, roll_no: true, name: true } },
          payments: { orderBy: { paid_at: 'desc' } },
        },
      });

      await audit({
        actorUserId: actor.id,
        action: "RESOURCE_UPDATE",
        targetType: 'FeePayment',
        targetId: fee.id,
        details: { amount: payload.amount, method: payload.method, new_status: newStatus },
        tx,
      });

      return fee;
    });

    emitToUser(existing.student.user_id, 'fee:updated', {
      fee_id: updated.id,
      amount_paid: payload.amount,
      status: updated.status,
    });

    return {
      ...updated,
      total_amount: Number(updated.total_amount),
      paid_amount: Number(updated.paid_amount),
      pending_amount: Math.max(0, Number(updated.total_amount) - Number(updated.paid_amount)),
      payments: updated.payments.map((p) => ({ ...p, amount: Number(p.amount) })),
    };
  };

  // ---------------- FINES ----------------
  const listFines = async (query, actor) => {
    const { empty, where } = await buildStudentScopeWhere(query, actor);
    if (empty) return { fines: [], summary: { totalUnpaid: 0, countUnpaid: 0 } };
    if (query.status) where.status = query.status;

    const fines = await db.fine.findMany({
      where,
      include: {
        student: { select: { id: true, roll_no: true, name: true, department: true, section: true } },
        imposer: { select: { id: true, name: true, role: true } },
      },
      orderBy: { created_at: 'desc' },
    });

    const formatted = fines.map((f) => ({ ...f, issuer: f.imposer, amount: Number(f.amount) }));
    const summary = formatted.reduce(
      (acc, f) => {
        if (f.status === 'unpaid') {
          acc.totalUnpaid += f.amount;
          acc.countUnpaid += 1;
        }
        return acc;
      },
      { totalUnpaid: 0, countUnpaid: 0 },
    );

    return { fines: formatted, summary };
  };

  const createFine = async (payload, actor) => {
    const student = await assertStudentWithinScope(payload.student_id, actor);

    const fine = await db.$transaction(async (tx) => {
      const created = await tx.fine.create({
        data: {
          student_id: student.id,
          amount: payload.amount,
          reason: payload.reason,
          status: 'unpaid',
          imposed_by: actor.id,
        },
        include: {
          student: { select: { id: true, user_id: true, roll_no: true, name: true, department: true } },
          imposer: { select: { id: true, name: true, role: true } },
        },
      });

      await tx.notice.create({
        data: {
          title: `Fine Imposed — ₹${payload.amount}`,
          content: `A fine of ₹${payload.amount} has been imposed on your account. Reason: ${payload.reason}`,
          type: 'alert',
          target_scope: `USER:${student.user_id}`,
          posted_by: actor.id,
        },
      });

      await audit({
        actorUserId: actor.id,
        action: "RESOURCE_CREATE",
        targetType: 'Fine',
        targetId: created.id,
        details: { student_roll: student.roll_no, amount: payload.amount, reason: payload.reason },
        tx,
      });

      return created;
    });

    emitToUser(student.user_id, 'fine:imposed', {
      id: fine.id,
      amount: Number(fine.amount),
      reason: fine.reason,
      issued_by: fine.imposer?.name,
    });

    return { ...fine, issuer: fine.imposer, amount: Number(fine.amount) };
  };

  const updateFine = async (id, payload, actor) => {
    const existing = await db.fine.findUnique({ where: { id }, include: { student: true } });
    if (!existing) throw ApiError.notFound('Fine record not found.');
    await assertStudentWithinScope(existing.student_id, actor);

    const updated = await db.$transaction(async (tx) => {
      const fine = await tx.fine.update({
        where: { id },
        data: {
          status: payload.status,
          ...(payload.reason ? { reason: payload.reason } : {}),
        },
        include: {
          student: { select: { id: true, roll_no: true, name: true, department: true } },
          imposer: { select: { id: true, name: true, role: true } },
        },
      });

      await audit({
        actorUserId: actor.id,
        action: "RESOURCE_UPDATE",
        targetType: 'Fine',
        targetId: fine.id,
        details: { previous_status: existing.status, status: payload.status },
        tx,
      });

      return fine;
    });

    return { ...updated, issuer: updated.imposer, amount: Number(updated.amount) };
  };

  // ---------------- EXAM FORMS ----------------
  const listExamForms = async (query, actor) => {
    const { empty, where } = await buildStudentScopeWhere(query, actor);
    if (empty) return [];
    if (query.status) where.status = query.status;

    return db.examForm.findMany({
      where,
      include: {
        student: { select: { id: true, roll_no: true, name: true, department: true, course: true, year: true } },
      },
      orderBy: { submitted_at: 'desc' },
    });
  };

  const submitExamForm = async (payload, actor) => {
    let studentId = payload.student_id;
    if (actor.role === ROLES.STUDENT) {
      const own = await db.student.findUnique({ where: { user_id: actor.id } });
      if (!own) throw ApiError.notFound('Student profile not found.');
      studentId = own.id;
    } else if (!studentId) {
      throw ApiError.badRequest('student_id is required.');
    }

    const form = await db.$transaction(async (tx) => {
      const created = await tx.examForm.create({
        data: {
          student_id: studentId,
          semester: payload.semester,
          academic_year: payload.academic_year,
          status: 'pending',
        },
        include: {
          student: { select: { id: true, roll_no: true, name: true, department: true } },
        },
      });

      await audit({
        actorUserId: actor.id,
        action: "RESOURCE_CREATE",
        targetType: 'ExamForm',
        targetId: created.id,
        details: { semester: payload.semester, academic_year: payload.academic_year },
        tx,
      });

      return created;
    });

    return form;
  };

  const reviewExamForm = async (id, payload, actor) => {
    const existing = await db.examForm.findUnique({ where: { id }, include: { student: true } });
    if (!existing) throw ApiError.notFound('Exam form not found.');
    await assertStudentWithinScope(existing.student_id, actor);

    const updated = await db.$transaction(async (tx) => {
      const form = await tx.examForm.update({
        where: { id },
        data: {
          status: payload.status,
          remarks: payload.remarks ?? null,
          reviewed_by: actor.id,
          reviewed_at: new Date(),
        },
        include: {
          student: { select: { id: true, user_id: true, roll_no: true, name: true, department: true } },
        },
      });

      await audit({
        actorUserId: actor.id,
        action: "RESOURCE_UPDATE",
        targetType: 'ExamForm',
        targetId: form.id,
        details: { status: payload.status, remarks: payload.remarks ?? null },
        tx,
      });

      return form;
    });

    emitToUser(existing.student.user_id, 'exam_form:reviewed', {
      id: updated.id,
      semester: updated.semester,
      status: updated.status,
      remarks: updated.remarks,
    });

    return updated;
  };

  return {
    listFees,
    createFee,
    recordPayment,
    listFines,
    createFine,
    updateFine,
    listExamForms,
    submitExamForm,
    reviewExamForm,
  };
};

export const financeService = createFinanceService();
