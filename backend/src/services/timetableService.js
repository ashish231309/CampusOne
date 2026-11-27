import { prisma } from '../config/prisma.js';
import { ROLES } from '../constants/roles.js';
import {
  DAY_ORDER,
  doTimeRangesOverlap,
  normaliseRoom,
  timeToMinutes,
} from '../constants/timetable.js';
import { isAllDepartmentScope } from '../middleware/rbac.js';
import { ApiError } from '../utils/ApiError.js';
import { writeAuditLog } from './auditLogService.js';

const TIMETABLE_INCLUDE = {
  course: {
    include: {
      department: true,
    },
  },
  faculty: {
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  },
  class_section: {
    select: {
      id: true,
      name: true,
      program: true,
      year: true,
      section: true,
    },
  },
};

const departmentMatchesScope = (department, scope) => {
  if (!department || !scope) return false;
  const target = String(scope).trim().toUpperCase();
  return (
    String(department.code ?? '').trim().toUpperCase() === target ||
    String(department.name ?? '').trim().toUpperCase() === target
  );
};

const assertAuthorityCanManageCourse = (actor, course) => {
  if (actor.role !== ROLES.AUTHORITY || isAllDepartmentScope(actor)) return;
  if (!departmentMatchesScope(course?.department, actor.department_scope)) {
    throw ApiError.forbidden(
      'You can only manage timetable slots for courses in your assigned department.',
    );
  }
};

const sortSlots = (slots) =>
  [...slots].sort((a, b) => {
    const dayDiff = (DAY_ORDER[a.day] ?? 99) - (DAY_ORDER[b.day] ?? 99);
    if (dayDiff !== 0) return dayDiff;
    return (timeToMinutes(a.start_time) ?? 0) - (timeToMinutes(b.start_time) ?? 0);
  });

/**
 * Pure conflict checker used by both create and update flows and directly
 * verifiable in unit tests.
 *
 * Enforces two hard scheduling invariants on the same day & overlapping time:
 *  1. No faculty member double-booked across classes.
 *  2. No classroom/lab room double-booked (case-insensitive match).
 */
export const detectTimetableConflicts = (candidate, existingSlotsOnDay = [], excludeId = null) => {
  const conflicts = [];
  const fieldErrors = {};
  const candidateRoom = normaliseRoom(candidate.room);

  for (const slot of existingSlotsOnDay) {
    if (excludeId && slot.id === excludeId) continue;

    if (!doTimeRangesOverlap(candidate.start_time, candidate.end_time, slot.start_time, slot.end_time)) {
      continue;
    }

    const courseLabel = slot.course?.code
      ? `${slot.course.code} (${slot.section})`
      : `Section ${slot.section}`;
    const facultyName = slot.faculty?.user?.name ?? 'Assigned faculty';
    const timeRange = `${slot.start_time}–${slot.end_time}`;

    if (slot.faculty_id === candidate.faculty_id) {
      const message = `${facultyName} is already scheduled for ${courseLabel} in ${slot.room} on ${slot.day} (${timeRange}).`;
      conflicts.push({
        type: 'faculty',
        conflictingSlotId: slot.id,
        day: slot.day,
        start_time: slot.start_time,
        end_time: slot.end_time,
        room: slot.room,
        course_code: slot.course?.code ?? null,
        faculty_name: facultyName,
        section: slot.section,
        message,
      });
      if (!fieldErrors.faculty_id) {
        fieldErrors.faculty_id = message;
      }
    }

    if (normaliseRoom(slot.room) === candidateRoom) {
      const message = `Room ${slot.room} is already booked for ${courseLabel} (${facultyName}) on ${slot.day} (${timeRange}).`;
      conflicts.push({
        type: 'room',
        conflictingSlotId: slot.id,
        day: slot.day,
        start_time: slot.start_time,
        end_time: slot.end_time,
        room: slot.room,
        course_code: slot.course?.code ?? null,
        faculty_name: facultyName,
        section: slot.section,
        message,
      });
      if (!fieldErrors.room) {
        fieldErrors.room = message;
      }
    }
  }

  const hasFacultyConflict = conflicts.some((item) => item.type === 'faculty');
  const hasRoomConflict = conflicts.some((item) => item.type === 'room');

  let summaryMessage = 'Timetable conflict detected.';
  if (hasFacultyConflict && hasRoomConflict) {
    summaryMessage =
      'Schedule conflict: both the selected faculty member and room are already booked during this time slot.';
  } else if (hasFacultyConflict) {
    summaryMessage =
      'Schedule conflict: the selected faculty member is already booked during this time slot.';
  } else if (hasRoomConflict) {
    summaryMessage =
      'Schedule conflict: the selected room is already booked during this time slot.';
  }

  return {
    hasConflicts: conflicts.length > 0,
    conflicts,
    fieldErrors,
    summaryMessage,
  };
};

export const createTimetableService = ({ db = prisma, audit = writeAuditLog } = {}) => {
  const list = async (query = {}, actor) => {
    const filters = [];

    if (actor.role === ROLES.STUDENT) {
      const profile = actor.student_profile;
      if (!profile) {
        return [];
      }

      filters.push({
        section: { equals: profile.section, mode: 'insensitive' },
      });
      filters.push({
        course: {
          department: {
            OR: [
              { code: { equals: profile.department, mode: 'insensitive' } },
              { name: { equals: profile.department, mode: 'insensitive' } },
            ],
          },
        },
      });
    } else if (actor.role === ROLES.FACULTY) {
      const facultyId = actor.faculty_profile?.id;
      if (!facultyId) {
        return [];
      }
      filters.push({ faculty_id: facultyId });
    } else if (actor.role === ROLES.AUTHORITY && !isAllDepartmentScope(actor)) {
      const scope = String(actor.department_scope ?? '').trim();
      filters.push({
        course: {
          department: {
            OR: [
              { code: { equals: scope, mode: 'insensitive' } },
              { name: { equals: scope, mode: 'insensitive' } },
            ],
          },
        },
      });
    }

    if (query.day) filters.push({ day: query.day });
    if (query.course_id) filters.push({ course_id: query.course_id });
    if (query.class_id && actor.role !== ROLES.STUDENT) {
      filters.push({ class_id: query.class_id });
    }
    if (query.faculty_id && actor.role !== ROLES.FACULTY) {
      filters.push({ faculty_id: query.faculty_id });
    }
    if (query.room) {
      filters.push({ room: { contains: query.room, mode: 'insensitive' } });
    }
    if (query.section && actor.role !== ROLES.STUDENT) {
      filters.push({ section: { equals: query.section, mode: 'insensitive' } });
    }
    if (query.department) {
      filters.push({
        course: {
          department: {
            OR: [
              { code: { equals: query.department, mode: 'insensitive' } },
              { name: { equals: query.department, mode: 'insensitive' } },
            ],
          },
        },
      });
    }

    const slots = await db.timetable.findMany({
      where: filters.length ? { AND: filters } : {},
      include: TIMETABLE_INCLUDE,
    });

    return sortSlots(slots);
  };

  const getById = async (id, actor) => {
    const slot = await db.timetable.findUnique({
      where: { id },
      include: TIMETABLE_INCLUDE,
    });

    if (!slot) {
      throw ApiError.notFound('Timetable slot not found.');
    }

    if (actor.role === ROLES.STUDENT) {
      const profile = actor.student_profile;
      const matchesSection =
        profile &&
        String(profile.section ?? '').trim().toUpperCase() ===
          String(slot.section ?? '').trim().toUpperCase();
      const matchesDept =
        profile && departmentMatchesScope(slot.course?.department, profile.department);

      if (!matchesSection || !matchesDept) {
        throw ApiError.forbidden('You do not have access to this timetable slot.');
      }
    } else if (actor.role === ROLES.FACULTY) {
      if (actor.faculty_profile?.id !== slot.faculty_id) {
        throw ApiError.forbidden('You may only view your own teaching timetable slots.');
      }
    } else if (actor.role === ROLES.AUTHORITY) {
      assertAuthorityCanManageCourse(actor, slot.course);
    }

    return slot;
  };

  const create = async (payload, actor) =>
    db.$transaction(async (tx) => {
      const [course, faculty] = await Promise.all([
        tx.course.findUnique({
          where: { id: payload.course_id },
          include: { department: true },
        }),
        tx.faculty.findUnique({
          where: { id: payload.faculty_id },
          include: { user: { select: { id: true, name: true } } },
        }),
      ]);

      if (!course) {
        throw ApiError.badRequest('Selected course does not exist.', {
          course_id: 'Select a valid course.',
        });
      }

      if (!faculty) {
        throw ApiError.badRequest('Selected faculty member does not exist.', {
          faculty_id: 'Select a valid faculty member.',
        });
      }

      assertAuthorityCanManageCourse(actor, course);

      const sameDaySlots = await tx.timetable.findMany({
        where: { day: payload.day },
        include: TIMETABLE_INCLUDE,
      });

      const conflictResult = detectTimetableConflicts(payload, sameDaySlots);
      if (conflictResult.hasConflicts) {
        throw ApiError.conflict(conflictResult.summaryMessage, {
          ...conflictResult.fieldErrors,
          conflicts: conflictResult.conflicts,
        });
      }

      const created = await tx.timetable.create({
        data: {
          course_id: payload.course_id,
          faculty_id: payload.faculty_id,
          class_id: payload.class_id ?? null,
          room: payload.room,
          day: payload.day,
          start_time: payload.start_time,
          end_time: payload.end_time,
          section: payload.section,
        },
        include: TIMETABLE_INCLUDE,
      });

      await audit({
        actorUserId: actor.id,
        action: 'TIMETABLE_CREATE',
        targetType: 'Timetable',
        targetId: created.id,
        details: {
          course_code: course.code,
          faculty_id: created.faculty_id,
          room: created.room,
          day: created.day,
          start_time: created.start_time,
          end_time: created.end_time,
          section: created.section,
        },
        tx,
      });

      return created;
    });

  const update = async (id, payload, actor) =>
    db.$transaction(async (tx) => {
      const existing = await tx.timetable.findUnique({
        where: { id },
        include: TIMETABLE_INCLUDE,
      });

      if (!existing) {
        throw ApiError.notFound('Timetable slot not found.');
      }

      assertAuthorityCanManageCourse(actor, existing.course);

      const merged = {
        course_id: payload.course_id ?? existing.course_id,
        faculty_id: payload.faculty_id ?? existing.faculty_id,
        class_id: payload.class_id !== undefined ? payload.class_id : existing.class_id,
        room: payload.room ?? existing.room,
        day: payload.day ?? existing.day,
        start_time: payload.start_time ?? existing.start_time,
        end_time: payload.end_time ?? existing.end_time,
        section: payload.section ?? existing.section,
      };

      const startMinutes = timeToMinutes(merged.start_time);
      const endMinutes = timeToMinutes(merged.end_time);
      if (startMinutes === null || endMinutes === null || endMinutes <= startMinutes) {
        throw ApiError.unprocessable('The submitted data failed validation.', {
          end_time: 'End time must be later than start time.',
        });
      }

      const [course, faculty] = await Promise.all([
        tx.course.findUnique({
          where: { id: merged.course_id },
          include: { department: true },
        }),
        tx.faculty.findUnique({
          where: { id: merged.faculty_id },
          include: { user: { select: { id: true, name: true } } },
        }),
      ]);

      if (!course) {
        throw ApiError.badRequest('Selected course does not exist.', {
          course_id: 'Select a valid course.',
        });
      }

      if (!faculty) {
        throw ApiError.badRequest('Selected faculty member does not exist.', {
          faculty_id: 'Select a valid faculty member.',
        });
      }

      assertAuthorityCanManageCourse(actor, course);

      const sameDaySlots = await tx.timetable.findMany({
        where: { day: merged.day },
        include: TIMETABLE_INCLUDE,
      });

      const conflictResult = detectTimetableConflicts(merged, sameDaySlots, id);
      if (conflictResult.hasConflicts) {
        throw ApiError.conflict(conflictResult.summaryMessage, {
          ...conflictResult.fieldErrors,
          conflicts: conflictResult.conflicts,
        });
      }

      const updated = await tx.timetable.update({
        where: { id },
        data: merged,
        include: TIMETABLE_INCLUDE,
      });

      await audit({
        actorUserId: actor.id,
        action: 'TIMETABLE_UPDATE',
        targetType: 'Timetable',
        targetId: updated.id,
        details: {
          before: {
            day: existing.day,
            start_time: existing.start_time,
            end_time: existing.end_time,
            room: existing.room,
            faculty_id: existing.faculty_id,
          },
          after: merged,
        },
        tx,
      });

      return updated;
    });

  const remove = async (id, actor) =>
    db.$transaction(async (tx) => {
      const existing = await tx.timetable.findUnique({
        where: { id },
        include: TIMETABLE_INCLUDE,
      });

      if (!existing) {
        throw ApiError.notFound('Timetable slot not found.');
      }

      assertAuthorityCanManageCourse(actor, existing.course);

      await tx.timetable.delete({ where: { id } });

      await audit({
        actorUserId: actor.id,
        action: 'TIMETABLE_DELETE',
        targetType: 'Timetable',
        targetId: existing.id,
        details: {
          course_code: existing.course?.code,
          day: existing.day,
          start_time: existing.start_time,
          end_time: existing.end_time,
          room: existing.room,
        },
        tx,
      });

      return { id: existing.id };
    });

  return { list, getById, create, update, remove };
};

export const timetableService = createTimetableService();
