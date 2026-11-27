import crypto from 'node:crypto';
import { prisma as defaultPrisma } from '../config/prisma.js';
import { emitToRoom, emitToUser } from '../config/socket.js';
import { writeAuditLog } from './auditLogService.js';
import { ApiError } from '../utils/ApiError.js';
import { ROLES } from '../constants/roles.js';

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const parseTimeToMinutes = (hhmm) => {
  const [h, m] = String(hhmm || '00:00').split(':').map(Number);
  return h * 60 + m;
};

/**
 * Pure aggregation helper — directly unit-testable in Jest.
 * Treats 'present' and 'late' as attended sessions for percentage calculation.
 */
export const aggregateAttendance = (records = []) => {
  const byCourseMap = new Map();
  const byDateMap = new Map();

  let present = 0;
  let late = 0;
  let absent = 0;

  for (const rec of records) {
    const status = rec.status;
    // Lab/Library facility entry/exit punches are logged in history without skewing lecture %
    if (status === 'entry' || status === 'exit') continue;
    if (status === 'present') present += 1;
    else if (status === 'late') late += 1;
    else absent += 1;

    const courseId = rec.course_id || 'general';
    const courseCode = rec.course?.code || 'GENERAL';
    const courseName = rec.course?.name || 'General / Event';

    if (!byCourseMap.has(courseId)) {
      byCourseMap.set(courseId, {
        course_id: courseId,
        code: courseCode,
        name: courseName,
        present: 0,
        late: 0,
        absent: 0,
        total: 0,
        percentage: 0,
      });
    }
    const cEntry = byCourseMap.get(courseId);
    cEntry[status] = (cEntry[status] || 0) + 1;
    cEntry.total += 1;

    const ts = new Date(rec.timestamp);
    const dateKey = Number.isNaN(ts.getTime()) ? 'unknown' : ts.toISOString().slice(0, 10);
    if (!byDateMap.has(dateKey)) {
      byDateMap.set(dateKey, { date: dateKey, present: 0, late: 0, absent: 0, records: [] });
    }
    const dEntry = byDateMap.get(dateKey);
    dEntry[status] = (dEntry[status] || 0) + 1;
    dEntry.records.push({
      id: rec.id,
      course_id: rec.course_id,
      course_code: courseCode,
      course_name: courseName,
      status,
      source: rec.source,
      timestamp: rec.timestamp,
      punch_direction: rec.punch_direction ?? null,
    });
  }

  const total = present + late + absent;
  const attended = present + late;
  const overallPercentage = total > 0 ? Math.round((attended / total) * 1000) / 10 : 0;

  const byCourse = Array.from(byCourseMap.values())
    .map((c) => ({
      ...c,
      percentage: c.total > 0 ? Math.round(((c.present + c.late) / c.total) * 1000) / 10 : 0,
    }))
    .sort((a, b) => a.code.localeCompare(b.code));

  const byDate = Array.from(byDateMap.values()).sort((a, b) => b.date.localeCompare(a.date));

  return {
    overall: {
      present,
      late,
      absent,
      attended,
      total,
      percentage: overallPercentage,
      meetsThreshold: total === 0 ? true : overallPercentage >= 75,
    },
    byCourse,
    byDate,
  };
};

const dayBounds = (dateStr) => {
  const base = dateStr ? new Date(`${dateStr}T00:00:00.000Z`) : new Date();
  const start = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), 0, 0, 0));
  const end = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), 23, 59, 59, 999));
  return { start, end };
};

export const createAttendanceService = ({ db = defaultPrisma, audit = writeAuditLog } = {}) => {
  const resolveTargetStudent = async (actor, requestedStudentId) => {
    if (actor.role === ROLES.STUDENT) {
      const own = await db.student.findUnique({ where: { user_id: actor.id } });
      if (!own) throw ApiError.notFound('Student profile not found.');
      if (requestedStudentId && requestedStudentId !== own.id) {
        throw ApiError.forbidden('Students may only view their own attendance.');
      }
      return own;
    }

    if (!requestedStudentId) {
      throw ApiError.badRequest('student_id query parameter is required.');
    }

    const student = await db.student.findUnique({ where: { id: requestedStudentId } });
    if (!student) throw ApiError.notFound('Student not found.');

    if (
      actor.role === ROLES.AUTHORITY &&
      actor.department_scope &&
      actor.department_scope !== 'ALL' &&
      student.department.toUpperCase() !== actor.department_scope.toUpperCase()
    ) {
      throw ApiError.forbidden('This student is outside your department scope.');
    }

    return student;
  };

  const getSummary = async (query, actor) => {
    const student = await resolveTargetStudent(actor, query.student_id);

    const where = { student_id: student.id };
    if (query.course_id) where.course_id = query.course_id;
    if (query.date) {
      const { start, end } = dayBounds(query.date);
      where.timestamp = { gte: start, lte: end };
    }

    const records = await db.attendance.findMany({
      where,
      include: {
        course: { select: { id: true, code: true, name: true } },
        device: { select: { id: true, device_code: true, type: true, mapped_room: true } },
      },
      orderBy: { timestamp: 'desc' },
    });

    const summary = aggregateAttendance(records);
    return {
      student: {
        id: student.id,
        roll_no: student.roll_no,
        name: student.name,
        department: student.department,
        course: student.course,
        section: student.section,
      },
      ...summary,
      recent: records.slice(0, 30),
    };
  };

  const list = async (query, actor) => {
    const where = {};

    if (actor.role === ROLES.STUDENT) {
      const own = await db.student.findUnique({ where: { user_id: actor.id } });
      if (!own) return [];
      where.student_id = own.id;
    } else if (query.student_id) {
      where.student_id = query.student_id;
    }

    if (actor.role === ROLES.AUTHORITY && actor.department_scope && actor.department_scope !== 'ALL') {
      where.student = { department: { equals: actor.department_scope, mode: 'insensitive' } };
    }

    if (query.course_id) where.course_id = query.course_id;
    if (query.source) where.source = query.source;
    if (query.status) where.status = query.status;
    if (query.date) {
      const { start, end } = dayBounds(query.date);
      where.timestamp = { gte: start, lte: end };
    } else if (query.from || query.to) {
      where.timestamp = {};
      if (query.from) where.timestamp.gte = new Date(query.from);
      if (query.to) where.timestamp.lte = new Date(query.to);
    }

    return db.attendance.findMany({
      where,
      include: {
        student: { select: { id: true, roll_no: true, name: true, department: true, section: true } },
        course: { select: { id: true, code: true, name: true } },
        device: { select: { id: true, device_code: true, type: true, mapped_room: true } },
      },
      orderBy: { timestamp: 'desc' },
      take: 300,
    });
  };

  const getRoster = async (query, actor) => {
    const course = await db.course.findUnique({
      where: { id: query.course_id },
      include: { department: true },
    });
    if (!course) throw ApiError.notFound('Course not found.');

    if (actor.role === ROLES.FACULTY) {
      const fac = await db.faculty.findUnique({ where: { user_id: actor.id } });
      if (!fac) throw ApiError.forbidden('Faculty profile not found.');
      const assigned = await db.timetable.findFirst({
        where: { faculty_id: fac.id, course_id: course.id },
      });
      if (!assigned && fac.department.toUpperCase() !== course.department.code.toUpperCase()) {
        throw ApiError.forbidden('You are not assigned to this course.');
      }
    }

    const studentWhere = {
      department: { equals: course.department.code, mode: 'insensitive' },
    };
    if (query.class_id) studentWhere.class_id = query.class_id;
    if (query.section) studentWhere.section = query.section.toUpperCase();

    const students = await db.student.findMany({
      where: studentWhere,
      include: { user: { select: { status: true } } },
      orderBy: { roll_no: 'asc' },
    });

    const dateStr = query.date || new Date().toISOString().slice(0, 10);
    const { start, end } = dayBounds(dateStr);

    const existing = await db.attendance.findMany({
      where: {
        course_id: course.id,
        student_id: { in: students.map((s) => s.id) },
        timestamp: { gte: start, lte: end },
      },
      orderBy: { timestamp: 'desc' },
    });

    const latestByStudent = new Map();
    for (const rec of existing) {
      if (!latestByStudent.has(rec.student_id)) {
        latestByStudent.set(rec.student_id, rec);
      }
    }

    const roster = students.map((st) => {
      const rec = latestByStudent.get(st.id);
      return {
        student_id: st.id,
        roll_no: st.roll_no,
        name: st.name,
        section: st.section,
        account_status: st.user?.status ?? 'active',
        existing_record_id: rec?.id ?? null,
        status: rec?.status ?? 'present',
        source: rec?.source ?? null,
        biometric_verified: rec?.source === 'biometric',
        timestamp: rec?.timestamp ?? null,
      };
    });

    return {
      date: dateStr,
      course: { id: course.id, code: course.code, name: course.name, department: course.department.code },
      roster,
    };
  };

  const markManual = async (payload, actor) => {
    const course = await db.course.findUnique({
      where: { id: payload.course_id },
      include: { department: true },
    });
    if (!course) throw ApiError.notFound('Course not found.');

    const dateStr = payload.date || new Date().toISOString().slice(0, 10);
    const { start, end } = dayBounds(dateStr);
    const stamp = new Date(`${dateStr}T${new Date().toISOString().slice(11, 19)}.000Z`);

    const saved = await db.$transaction(async (tx) => {
      const results = [];
      for (const entry of payload.entries) {
        const student = await tx.student.findUnique({
          where: { id: entry.student_id },
          select: { id: true, user_id: true, name: true, roll_no: true },
        });
        if (!student) continue;

        const existing = await tx.attendance.findFirst({
          where: {
            student_id: student.id,
            course_id: course.id,
            timestamp: { gte: start, lte: end },
          },
          orderBy: { timestamp: 'desc' },
        });

        let record;
        if (existing) {
          record = await tx.attendance.update({
            where: { id: existing.id },
            data: {
              status: entry.status,
              source: 'manual',
              marked_by: actor.id,
            },
          });
        } else {
          record = await tx.attendance.create({
            data: {
              student_id: student.id,
              course_id: course.id,
              source: 'manual',
              status: entry.status,
              marked_by: actor.id,
              timestamp: stamp,
            },
          });
        }
        results.push({ record, userId: student.user_id });
      }

      await audit({
        actorUserId: actor.id,
        action: "RESOURCE_UPDATE",
        targetType: 'Attendance',
        targetId: course.id,
        details: { course_code: course.code, date: dateStr, count: results.length },
        tx,
      });

      return results;
    });

    for (const item of saved) {
      emitToUser(item.userId, 'attendance:marked', {
        course_code: course.code,
        course_name: course.name,
        status: item.record.status,
        source: 'manual',
        timestamp: item.record.timestamp,
      });
    }

    return {
      date: dateStr,
      course: { id: course.id, code: course.code, name: course.name },
      count: saved.length,
    };
  };

  /**
   * Stage 4 Biometric Device Webhook:
   * - Verifies X-Device-Api-Key against Device.api_key_hash
   * - Resolves student by fingerprint_template_ref, roll_no, or student_id
   * - Classroom device: matches active timetable slot for mapped_room; falls back to student's department course
   * - Lab / Library device: toggles entry/exit direction
   * - Emits real-time Socket.io punch event to student & faculty/admin rooms
   */
  const recordBiometricPunch = async (payload, deviceApiKey) => {
    if (!deviceApiKey) {
      throw ApiError.unauthorized('Missing X-Device-Api-Key header.');
    }

    const device = await db.device.findUnique({ where: { device_code: payload.device_code } });
    if (!device || !device.is_active) {
      throw ApiError.unauthorized('Unregistered or inactive biometric device.');
    }

    const incomingHash = sha256(deviceApiKey);
    if (incomingHash !== device.api_key_hash) {
      throw ApiError.unauthorized('Invalid device API key.');
    }

    let student = null;
    if (payload.student_id) {
      student = await db.student.findUnique({ where: { id: payload.student_id } });
    } else if (payload.fingerprint_template_ref) {
      student = await db.student.findFirst({
        where: { fingerprint_template_ref: payload.fingerprint_template_ref },
      });
    } else if (payload.roll_no) {
      student = await db.student.findUnique({ where: { roll_no: payload.roll_no } });
    }

    if (!student) {
      throw ApiError.notFound('No student matched the provided biometric template or roll number.');
    }

    const punchTime = payload.timestamp ? new Date(payload.timestamp) : new Date();
    const dayName = DAY_NAMES[punchTime.getDay()];
    const punchMinutes = punchTime.getHours() * 60 + punchTime.getMinutes();

    let matchedSlot = null;
    let courseId = null;
    let punchDirection = null;
    let status = 'present';

    if (device.type === 'classroom') {
      const roomSlots = await db.timetable.findMany({
        where: { room: { equals: device.mapped_room, mode: 'insensitive' }, day: dayName },
        include: { course: true, faculty: { select: { user_id: true } } },
      });

      // Match active slot (±20 min window)
      matchedSlot = roomSlots.find((s) => {
        const startMin = parseTimeToMinutes(s.start_time) - 20;
        const endMin = parseTimeToMinutes(s.end_time) + 15;
        return punchMinutes >= startMin && punchMinutes <= endMin;
      });

      // Fallback to first slot in that room on any day if punched during testing outside class hours
      if (!matchedSlot) {
        matchedSlot = await db.timetable.findFirst({
          where: { room: { equals: device.mapped_room, mode: 'insensitive' } },
          include: { course: true, faculty: { select: { user_id: true } } },
        });
      }

      if (matchedSlot) {
        courseId = matchedSlot.course_id;
        const slotStart = parseTimeToMinutes(matchedSlot.start_time);
        if (roomSlots.includes(matchedSlot) && punchMinutes > slotStart + 15) {
          status = 'late';
        }
      }
    } else {
      // Lab or Library: toggle entry / exit based on punch count today
      const { start, end } = dayBounds(punchTime.toISOString().slice(0, 10));
      const todayCount = await db.attendance.count({
        where: {
          student_id: student.id,
          device_id: device.id,
          timestamp: { gte: start, lte: end },
        },
      });
      punchDirection =
        payload.event_type === 'entry' || payload.event_type === 'exit'
          ? payload.event_type
          : todayCount % 2 === 0
            ? 'entry'
            : 'exit';
      status = punchDirection;
    }

    const record = await db.$transaction(async (tx) => {
      const created = await tx.attendance.create({
        data: {
          student_id: student.id,
          course_id: courseId,
          timetable_id: matchedSlot?.id ?? null,
          device_id: device.id,
          source: 'biometric',
          status,
          timestamp: punchTime,
        },
        include: {
          student: { select: { id: true, roll_no: true, name: true, department: true, section: true } },
          course: { select: { id: true, code: true, name: true } },
          device: { select: { id: true, device_code: true, type: true, mapped_room: true } },
        },
      });

      await audit({
        actorUserId: null,
        action: "RESOURCE_CREATE",
        targetType: 'BiometricAttendance',
        targetId: created.id,
        details: {
          device_code: device.device_code,
          device_type: device.type,
          mapped_room: device.mapped_room,
          student_roll: student.roll_no,
          status,
          punch_direction: punchDirection,
        },
        tx,
      });

      return created;
    });

    const eventPayload = {
      id: record.id,
      student_id: student.id,
      roll_no: student.roll_no,
      student_name: student.name,
      course_id: record.course_id,
      course_code: record.course?.code ?? null,
      course_name: record.course?.name ?? null,
      device_code: device.device_code,
      device_type: device.type,
      mapped_room: device.mapped_room,
      status: record.status,
      punch_direction: punchDirection,
      source: 'biometric',
      timestamp: record.timestamp,
    };

    emitToUser(student.user_id, 'attendance:marked', eventPayload);
    if (matchedSlot?.faculty?.user_id) {
      emitToUser(matchedSlot.faculty.user_id, 'attendance:biometric_punch', eventPayload);
    }
    emitToRoom('role:admin', 'attendance:biometric_punch', eventPayload);
    emitToRoom('role:faculty', 'attendance:biometric_punch', eventPayload);

    return { record: { ...record, punch_direction: punchDirection }, matched_slot_id: matchedSlot?.id ?? null };
  };

  return {
    getSummary,
    list,
    getRoster,
    markManual,
    recordBiometricPunch,
  };
};

export const attendanceService = createAttendanceService();
