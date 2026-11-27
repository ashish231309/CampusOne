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

const STUDENT_INCLUDE = {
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
};

const assertAuthorityCanAccessDepartment = (actor, department) => {
  if (actor.role !== ROLES.AUTHORITY || isAllDepartmentScope(actor)) return;
  if (!hasDepartmentAccess(actor, department)) {
    throw ApiError.forbidden(
      'This student record belongs to a department outside your assigned scope.',
    );
  }
};

export const createStudentService = ({ db = prisma, audit = writeAuditLog } = {}) => {
  const resolveFacultyCohortFilters = async (actor) => {
    const facultyId = actor.faculty_profile?.id;
    if (!facultyId) return null;

    const slots = await db.timetable.findMany({
      where: { faculty_id: facultyId },
      include: {
        course: {
          include: { department: true },
        },
      },
    });

    if (!slots.length) return null;

    return slots.map((slot) => {
      const departmentNames = [
        slot.course?.department?.code,
        slot.course?.department?.name,
      ].filter(Boolean);

      return {
        AND: [
          { section: { equals: slot.section, mode: 'insensitive' } },
          {
            OR: departmentNames.map((dept) => ({
              department: { equals: dept, mode: 'insensitive' },
            })),
          },
        ],
      };
    });
  };

  const list = async (query = {}, actor) => {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const sortBy = query.sortBy ?? 'roll_no';
    const sortOrder = query.sortOrder ?? 'asc';

    const filters = [];

    if (actor.role === ROLES.STUDENT) {
      filters.push({ user_id: actor.id });
    } else if (actor.role === ROLES.FACULTY) {
      const cohortFilters = await resolveFacultyCohortFilters(actor);
      if (!cohortFilters) {
        return {
          items: [],
          meta: { page, limit, total: 0, totalPages: 0 },
        };
      }
      filters.push({ OR: cohortFilters });
    } else if (actor.role === ROLES.AUTHORITY) {
      const deptFilter = buildDepartmentScopeFilter(actor, 'department');
      if (Object.keys(deptFilter).length > 0) {
        filters.push(deptFilter);
      }
    }

    if (query.department) {
      filters.push({ department: { equals: query.department, mode: 'insensitive' } });
    }
    if (query.course) {
      filters.push({ course: { contains: query.course, mode: 'insensitive' } });
    }
    if (query.section) {
      filters.push({ section: { equals: query.section, mode: 'insensitive' } });
    }
    if (query.class_id) {
      filters.push({ class_id: query.class_id });
    }
    if (query.year !== undefined) {
      filters.push({ year: query.year });
    }
    if (query.status) {
      filters.push({ user: { status: query.status } });
    }
    if (query.search) {
      filters.push({
        OR: [
          { roll_no: { contains: query.search, mode: 'insensitive' } },
          { course: { contains: query.search, mode: 'insensitive' } },
          { department: { contains: query.search, mode: 'insensitive' } },
          { user: { name: { contains: query.search, mode: 'insensitive' } } },
          { user: { email: { contains: query.search, mode: 'insensitive' } } },
        ],
      });
    }

    const where = filters.length ? { AND: filters } : {};

    const [items, total] = await Promise.all([
      db.student.findMany({
        where,
        include: STUDENT_INCLUDE,
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
      }),
      db.student.count({ where }),
    ]);

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  };

  const getById = async (id, actor) => {
    const student = await db.student.findUnique({
      where: { id },
      include: STUDENT_INCLUDE,
    });

    if (!student) {
      throw ApiError.notFound('Student record not found.');
    }

    if (actor.role === ROLES.STUDENT && student.user_id !== actor.id) {
      throw ApiError.forbidden('You may only view your own student profile.');
    }

    if (actor.role === ROLES.AUTHORITY) {
      assertAuthorityCanAccessDepartment(actor, student.department);
    }

    if (actor.role === ROLES.FACULTY) {
      const facultyId = actor.faculty_profile?.id;
      const slots = facultyId
        ? await db.timetable.findMany({
            where: { faculty_id: facultyId },
            include: { course: { include: { department: true } } },
          })
        : [];

      const studentDept = String(student.department ?? '').trim().toUpperCase();
      const studentSection = String(student.section ?? '').trim().toUpperCase();

      const teachesCohort = slots.some((slot) => {
        const slotSection = String(slot.section ?? '').trim().toUpperCase();
        const deptCode = String(slot.course?.department?.code ?? '').trim().toUpperCase();
        const deptName = String(slot.course?.department?.name ?? '').trim().toUpperCase();
        return slotSection === studentSection && (studentDept === deptCode || studentDept === deptName);
      });

      if (!teachesCohort) {
        throw ApiError.forbidden('This student is not enrolled in any of your assigned classes.');
      }
    }

    return student;
  };

  const create = async (payload, actor) => {
    assertAuthorityCanAccessDepartment(actor, payload.department);

    const passwordHash = await hashPassword(payload.password);

    return db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: payload.name,
          email: payload.email,
          password_hash: passwordHash,
          role: ROLES.STUDENT,
          department_scope: null,
          status: USER_STATUS.ACTIVE,
        },
      });

      const student = await tx.student.create({
        data: {
          user_id: user.id,
          roll_no: payload.roll_no,
          name: payload.name,
          year: payload.year,
          course: payload.course,
          section: payload.section,
          department: payload.department,
          class_id: payload.class_id ?? null,
          contact_info: payload.contact_info ?? undefined,
          fingerprint_template_ref: payload.fingerprint_template_ref ?? null,
        },
        include: STUDENT_INCLUDE,
      });

      await audit({
        actorUserId: actor.id,
        action: 'STUDENT_CREATE',
        targetType: 'Student',
        targetId: student.id,
        details: { roll_no: student.roll_no, department: student.department, course: student.course },
        tx,
      });

      return student;
    });
  };

  const update = async (id, payload, actor) =>
    db.$transaction(async (tx) => {
      const existing = await tx.student.findUnique({
        where: { id },
        include: STUDENT_INCLUDE,
      });

      if (!existing) {
        throw ApiError.notFound('Student record not found.');
      }

      assertAuthorityCanAccessDepartment(actor, existing.department);
      if (payload.department !== undefined) {
        assertAuthorityCanAccessDepartment(actor, payload.department);
      }

      const { email, ...studentFields } = payload;

      if (email !== undefined || payload.name !== undefined) {
        await tx.user.update({
          where: { id: existing.user_id },
          data: {
            ...(email !== undefined ? { email } : {}),
            ...(payload.name !== undefined ? { name: payload.name } : {}),
          },
        });
      }

      const updated = await tx.student.update({
        where: { id },
        data: studentFields,
        include: STUDENT_INCLUDE,
      });

      await audit({
        actorUserId: actor.id,
        action: 'STUDENT_UPDATE',
        targetType: 'Student',
        targetId: updated.id,
        details: { roll_no: updated.roll_no, changes: payload },
        tx,
      });

      return updated;
    });

  const remove = async (id, actor) =>
    db.$transaction(async (tx) => {
      const existing = await tx.student.findUnique({
        where: { id },
        include: STUDENT_INCLUDE,
      });

      if (!existing) {
        throw ApiError.notFound('Student record not found.');
      }

      assertAuthorityCanAccessDepartment(actor, existing.department);

      await tx.user.delete({ where: { id: existing.user_id } });

      await audit({
        actorUserId: actor.id,
        action: 'STUDENT_DELETE',
        targetType: 'Student',
        targetId: existing.id,
        details: { roll_no: existing.roll_no, department: existing.department },
        tx,
      });

      return { id: existing.id };
    });

  const getSelfProfile = async (actor) => {
    const student = await db.student.findUnique({
      where: { user_id: actor.id },
      include: {
        ...STUDENT_INCLUDE,
        class_section: { include: { department: true } },
      },
    });
    if (!student) throw ApiError.notFound('Student profile not found.');
    return student;
  };

  const updateSelfProfile = async (payload, actor) =>
    db.$transaction(async (tx) => {
      const existing = await tx.student.findUnique({ where: { user_id: actor.id } });
      if (!existing) throw ApiError.notFound('Student profile not found.');

      if (payload.name !== undefined) {
        await tx.user.update({
          where: { id: actor.id },
          data: { name: payload.name },
        });
      }

      const mergedContact =
        payload.contact_info !== undefined
          ? { ...(existing.contact_info ?? {}), ...(payload.contact_info ?? {}) }
          : existing.contact_info;

      const updated = await tx.student.update({
        where: { id: existing.id },
        data: {
          ...(payload.name !== undefined ? { name: payload.name } : {}),
          ...(payload.contact_info !== undefined ? { contact_info: mergedContact } : {}),
        },
        include: {
          ...STUDENT_INCLUDE,
          class_section: { include: { department: true } },
        },
      });

      await audit({
        actorUserId: actor.id,
        action: 'STUDENT_PROFILE_SELF_UPDATE',
        targetType: 'Student',
        targetId: updated.id,
        details: { updatedFields: Object.keys(payload) },
        tx,
      });

      return updated;
    });

  return { list, getById, getSelfProfile, updateSelfProfile, create, update, remove };
};

export const studentService = createStudentService();
