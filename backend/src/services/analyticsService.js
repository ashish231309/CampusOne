import { prisma } from '../config/prisma.js';
import { ROLES } from '../constants/roles.js';

const LECTURE_STATUSES = ['present', 'absent', 'late', 'excused'];
const ATTENDED_STATUSES = new Set(['present', 'late', 'excused']);

export const createAnalyticsService = (db = prisma) => {
  const getOverview = async (actor) => {
    const scope =
      actor.role === ROLES.AUTHORITY &&
      actor.department_scope &&
      actor.department_scope.toUpperCase() !== 'ALL'
        ? actor.department_scope.trim().toUpperCase()
        : null;

    const studentWhere = scope ? { department: scope } : {};
    const deptWhere = scope ? { code: scope } : {};

    const [
      departments,
      students,
      facultyCount,
      coursesCount,
      attendanceRows,
      fees,
      fines,
      examForms,
      attempts,
      disciplinaryCount,
      devices,
      eventsCount,
    ] = await Promise.all([
      db.department.findMany({ where: deptWhere, orderBy: { code: 'asc' } }),
      db.student.findMany({
        where: studentWhere,
        select: {
          id: true,
          roll_no: true,
          name: true,
          department: true,
          year: true,
          section: true,
          user: { select: { status: true } },
        },
      }),
      db.faculty.count({ where: scope ? { department: scope } : {} }),
      db.course.count({
        where: scope ? { department: { code: scope } } : {},
      }),
      db.attendance.findMany({
        where: {
          status: { in: LECTURE_STATUSES },
          student: studentWhere,
        },
        select: { student_id: true, status: true, source: true },
      }),
      db.fee.findMany({
        where: { student: studentWhere },
        select: {
          id: true,
          total_amount: true,
          paid_amount: true,
          status: true,
          student: { select: { department: true } },
        },
      }),
      db.fine.findMany({
        where: { student: studentWhere },
        select: { id: true, amount: true, status: true },
      }),
      db.examForm.findMany({
        where: { student: studentWhere },
        select: { id: true, status: true },
      }),
      db.assessmentAttempt.findMany({
        where: { student: studentWhere },
        select: { id: true, status: true, strikes: true, auto_submitted: true },
      }),
      db.disciplinaryLog.count({
        where: { student: studentWhere },
      }),
      db.device.findMany({
        select: { id: true, is_active: true, type: true },
      }),
      db.event.count(),
    ]);

    // Per-student attendance map to identify <75% risk and department averages
    const studentStats = new Map();
    for (const s of students) {
      studentStats.set(s.id, { total: 0, attended: 0, department: s.department });
    }
    for (const row of attendanceRows) {
      const bucket = studentStats.get(row.student_id);
      if (!bucket) continue;
      bucket.total += 1;
      if (ATTENDED_STATUSES.has(row.status)) bucket.attended += 1;
    }

    let lowAttendanceCount = 0;
    let totalAttended = 0;
    let totalLectures = 0;
    const deptAttendanceMap = new Map();
    for (const d of departments) {
      deptAttendanceMap.set(d.code, {
        code: d.code,
        name: d.name,
        students: 0,
        attended: 0,
        total: 0,
        lowAttendanceStudents: 0,
        feesBilled: 0,
        feesCollected: 0,
      });
    }

    for (const s of students) {
      const st = studentStats.get(s.id);
      const dBucket = deptAttendanceMap.get(s.department);
      if (dBucket) dBucket.students += 1;
      if (st && st.total > 0) {
        totalAttended += st.attended;
        totalLectures += st.total;
        if (dBucket) {
          dBucket.attended += st.attended;
          dBucket.total += st.total;
        }
        if ((st.attended / st.total) * 100 < 75) {
          lowAttendanceCount += 1;
          if (dBucket) dBucket.lowAttendanceStudents += 1;
        }
      }
    }

    // Fees aggregation
    let feesTotalBilled = 0;
    let feesTotalCollected = 0;
    const feeStatusCounts = { paid: 0, partial: 0, pending: 0, overdue: 0 };
    for (const f of fees) {
      const billed = Number(f.total_amount);
      const paid = Number(f.paid_amount);
      feesTotalBilled += billed;
      feesTotalCollected += paid;
      feeStatusCounts[f.status] = (feeStatusCounts[f.status] ?? 0) + 1;
      const dBucket = deptAttendanceMap.get(f.student?.department);
      if (dBucket) {
        dBucket.feesBilled += billed;
        dBucket.feesCollected += paid;
      }
    }

    // Fines aggregation
    let finesTotalAmount = 0;
    let finesUnpaidAmount = 0;
    let finesUnpaidCount = 0;
    for (const fi of fines) {
      const amt = Number(fi.amount);
      finesTotalAmount += amt;
      if (fi.status === 'unpaid') {
        finesUnpaidAmount += amt;
        finesUnpaidCount += 1;
      }
    }

    // Exam forms distribution
    const examFormCounts = { pending: 0, approved: 0, rejected: 0 };
    for (const ef of examForms) {
      examFormCounts[ef.status] = (examFormCounts[ef.status] ?? 0) + 1;
    }

    // Proctoring metrics
    const proctoring = {
      totalAttempts: attempts.length,
      flaggedAttempts: attempts.filter((a) => a.strikes > 0).length,
      autoSubmitted: attempts.filter((a) => a.auto_submitted).length,
      pendingReview: attempts.filter((a) => a.status === 'pending_review').length,
    };

    const departmentBreakdown = Array.from(deptAttendanceMap.values()).map((d) => ({
      code: d.code,
      name: d.name,
      students: d.students,
      attendancePct: d.total > 0 ? Number(((d.attended / d.total) * 100).toFixed(1)) : 0,
      lowAttendanceStudents: d.lowAttendanceStudents,
      feesBilled: Number(d.feesBilled.toFixed(2)),
      feesCollected: Number(d.feesCollected.toFixed(2)),
      collectionRatePct:
        d.feesBilled > 0 ? Number(((d.feesCollected / d.feesBilled) * 100).toFixed(1)) : 0,
    }));

    return {
      scope: scope ?? 'ALL',
      kpis: {
        totalStudents: students.length,
        blockedStudents: students.filter((s) => s.user?.status === 'blocked').length,
        totalFaculty: facultyCount,
        totalCourses: coursesCount,
        averageAttendancePct:
          totalLectures > 0 ? Number(((totalAttended / totalLectures) * 100).toFixed(1)) : 0,
        lowAttendanceCount,
        feesTotalBilled: Number(feesTotalBilled.toFixed(2)),
        feesTotalCollected: Number(feesTotalCollected.toFixed(2)),
        feeCollectionRatePct:
          feesTotalBilled > 0
            ? Number(((feesTotalCollected / feesTotalBilled) * 100).toFixed(1))
            : 0,
        finesTotalAmount: Number(finesTotalAmount.toFixed(2)),
        finesUnpaidAmount: Number(finesUnpaidAmount.toFixed(2)),
        finesUnpaidCount,
        disciplinaryActions: disciplinaryCount,
        activeDevices: devices.filter((d) => d.is_active).length,
        totalDevices: devices.length,
        totalEvents: eventsCount,
      },
      feeStatusCounts,
      examFormCounts,
      proctoring,
      departmentBreakdown,
    };
  };

  return { getOverview };
};

export const analyticsService = createAnalyticsService();
