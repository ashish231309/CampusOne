import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';

process.env.NODE_ENV = 'test';

const { createApp } = await import('../src/app.js');
const { createRequireAuth } = await import('../src/middleware/requireAuth.js');
const { createApiRouter } = await import('../src/routes/index.js');
const { createAuthRouter } = await import('../src/routes/authRoutes.js');
const { createAuthController } = await import('../src/controllers/authController.js');
const { createAuthService } = await import('../src/services/authService.js');
const { createDepartmentRouter } = await import('../src/routes/departmentRoutes.js');
const { createDepartmentController } = await import('../src/controllers/departmentController.js');
const { createDepartmentService } = await import('../src/services/departmentService.js');
const { createCourseRouter } = await import('../src/routes/courseRoutes.js');
const { createCourseController } = await import('../src/controllers/courseController.js');
const { createCourseService } = await import('../src/services/courseService.js');
const { createStudentRouter } = await import('../src/routes/studentRoutes.js');
const { createStudentController } = await import('../src/controllers/studentController.js');
const { createStudentService } = await import('../src/services/studentService.js');
const { createFacultyRouter } = await import('../src/routes/facultyRoutes.js');
const { createFacultyController } = await import('../src/controllers/facultyController.js');
const { createFacultyService } = await import('../src/services/facultyService.js');
const { createTimetableRouter } = await import('../src/routes/timetableRoutes.js');
const { createTimetableController } = await import('../src/controllers/timetableController.js');
const { createTimetableService, detectTimetableConflicts } = await import(
  '../src/services/timetableService.js'
);
const { hashPassword } = await import('../src/utils/password.js');
const { signAccessToken } = await import('../src/utils/token.js');

let passed = 0;
const test = async (name, fn) => {
  await fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
};

const prismaError = (code, meta = {}) =>
  new Prisma.PrismaClientKnownRequestError(`Prisma mock error ${code}`, {
    code,
    clientVersion: '6.19.3',
    meta,
  });

const matchesStringFilter = (value, filter) => {
  if (filter === undefined) return true;
  if (typeof filter === 'string') return value === filter;
  if (filter && typeof filter === 'object') {
    const val = String(value ?? '');
    const ci = filter.mode === 'insensitive';
    if (filter.equals !== undefined) {
      return ci ? val.toLowerCase() === String(filter.equals).toLowerCase() : val === filter.equals;
    }
    if (filter.contains !== undefined) {
      return ci
        ? val.toLowerCase().includes(String(filter.contains).toLowerCase())
        : val.includes(filter.contains);
    }
    if (Array.isArray(filter.in)) {
      return filter.in.includes(value);
    }
  }
  return true;
};

const createStage2Db = (seed) => {
  const users = new Map(seed.users.map((u) => [u.id, { ...u }]));
  const departments = new Map(seed.departments.map((d) => [d.id, { ...d }]));
  const courses = new Map(seed.courses.map((c) => [c.id, { ...c }]));
  const faculty = new Map(seed.faculty.map((f) => [f.id, { ...f }]));
  const students = new Map(seed.students.map((s) => [s.id, { ...s }]));
  const timetable = new Map(seed.timetable.map((t) => [t.id, { ...t }]));
  const auditLogs = [];

  const hydrateUser = (u) => {
    if (!u) return null;
    const studentProfile = [...students.values()].find((s) => s.user_id === u.id) ?? null;
    const facultyProfile = [...faculty.values()].find((f) => f.user_id === u.id) ?? null;
    return {
      ...u,
      student_profile: studentProfile ? { ...studentProfile } : null,
      faculty_profile: facultyProfile ? { ...facultyProfile } : null,
    };
  };

  const hydrateCourse = (c) => {
    if (!c) return null;
    const dept = departments.get(c.department_id) ?? null;
    return {
      ...c,
      department: dept ? { id: dept.id, name: dept.name, code: dept.code } : null,
      _count: {
        timetable_slots: [...timetable.values()].filter((t) => t.course_id === c.id).length,
      },
    };
  };

  const hydrateFaculty = (f) => {
    if (!f) return null;
    const u = users.get(f.user_id) ?? null;
    return {
      ...f,
      user: u
        ? {
            id: u.id,
            name: u.name,
            email: u.email,
            role: u.role,
            department_scope: u.department_scope,
            status: u.status,
            created_at: u.created_at,
          }
        : null,
      _count: {
        timetable_slots: [...timetable.values()].filter((t) => t.faculty_id === f.id).length,
      },
    };
  };

  const hydrateStudent = (s) => {
    if (!s) return null;
    const u = users.get(s.user_id) ?? null;
    return {
      ...s,
      user: u
        ? {
            id: u.id,
            name: u.name,
            email: u.email,
            role: u.role,
            department_scope: u.department_scope,
            status: u.status,
            created_at: u.created_at,
          }
        : null,
    };
  };

  const hydrateSlot = (t) => {
    if (!t) return null;
    const c = hydrateCourse(courses.get(t.course_id));
    const f = hydrateFaculty(faculty.get(t.faculty_id));
    return {
      ...t,
      course: c
        ? {
            id: c.id,
            code: c.code,
            name: c.name,
            credits: c.credits,
            department_id: c.department_id,
            department: c.department,
          }
        : null,
      faculty: f
        ? {
            id: f.id,
            user_id: f.user_id,
            department: f.department,
            designation: f.designation,
            user: f.user ? { id: f.user.id, name: f.user.name, email: f.user.email } : null,
          }
        : null,
    };
  };

  const matchStudentWhere = (s, where = {}) => {
    if (!where) return true;
    const hydrated = hydrateStudent(s);
    if (where.id && s.id !== where.id) return false;
    if (where.user_id && s.user_id !== where.user_id) return false;
    if (where.department && !matchesStringFilter(s.department, where.department)) return false;
    if (where.section && !matchesStringFilter(s.section, where.section)) return false;
    if (where.course && !matchesStringFilter(s.course, where.course)) return false;
    if (where.year !== undefined && s.year !== where.year) return false;
    if (where.user?.name && !matchesStringFilter(hydrated.user?.name, where.user.name)) return false;
    if (where.user?.email && !matchesStringFilter(hydrated.user?.email, where.user.email)) return false;
    if (where.user?.status && hydrated.user?.status !== where.user.status) return false;
    if (where.roll_no && !matchesStringFilter(s.roll_no, where.roll_no)) return false;
    if (where.AND && !where.AND.every((clause) => matchStudentWhere(s, clause))) return false;
    if (where.OR && !where.OR.some((clause) => matchStudentWhere(s, clause))) return false;
    return true;
  };

  const matchDepartmentWhere = (dept, where = {}) => {
    if (!dept) return false;
    if (where.code && !matchesStringFilter(dept.code, where.code)) return false;
    if (where.name && !matchesStringFilter(dept.name, where.name)) return false;
    if (where.AND && !where.AND.every((c) => matchDepartmentWhere(dept, c))) return false;
    if (where.OR && !where.OR.some((c) => matchDepartmentWhere(dept, c))) return false;
    return true;
  };

  const matchCourseWhere = (c, where = {}) => {
    if (!where) return true;
    if (where.id && c.id !== where.id) return false;
    if (where.department_id && c.department_id !== where.department_id) return false;
    if (where.code && !matchesStringFilter(c.code, where.code)) return false;
    if (where.name && !matchesStringFilter(c.name, where.name)) return false;
    if (where.department && !matchDepartmentWhere(c.department, where.department)) return false;
    if (where.AND && !where.AND.every((clause) => matchCourseWhere(c, clause))) return false;
    if (where.OR && !where.OR.some((clause) => matchCourseWhere(c, clause))) return false;
    return true;
  };

  const matchFacultyWhere = (f, where = {}) => {
    if (!where) return true;
    if (where.id && f.id !== where.id) return false;
    if (where.user_id && f.user_id !== where.user_id) return false;
    if (where.department && !matchesStringFilter(f.department, where.department)) return false;
    if (where.designation && !matchesStringFilter(f.designation, where.designation)) return false;
    if (where.AND && !where.AND.every((clause) => matchFacultyWhere(f, clause))) return false;
    if (where.OR && !where.OR.some((clause) => matchFacultyWhere(f, clause))) return false;
    return true;
  };

  const matchSlotWhere = (t, where = {}) => {
    const hydrated = hydrateSlot(t);
    if (where.day && t.day !== where.day) return false;
    if (where.faculty_id && t.faculty_id !== where.faculty_id) return false;
    if (where.course_id && t.course_id !== where.course_id) return false;
    if (where.section && !matchesStringFilter(t.section, where.section)) return false;
    if (where.room && !matchesStringFilter(t.room, where.room)) return false;
    if (where.course && !matchCourseWhere(hydrated.course, where.course)) return false;
    if (where.AND && !where.AND.every((clause) => matchSlotWhere(t, clause))) return false;
    if (where.OR && !where.OR.some((clause) => matchSlotWhere(t, clause))) return false;
    return true;
  };

  const db = {
    auditLogs,
    user: {
      findUnique: async ({ where }) => {
        const found = where.id
          ? users.get(where.id)
          : [...users.values()].find((u) => u.email === where.email);
        return hydrateUser(found ?? null);
      },
      create: async ({ data }) => {
        if ([...users.values()].some((u) => u.email === data.email)) {
          throw prismaError('P2002', { target: ['email'] });
        }
        const record = {
          id: crypto.randomUUID(),
          department_scope: null,
          status: 'active',
          created_at: new Date(),
          ...data,
        };
        users.set(record.id, record);
        return { ...record };
      },
      update: async ({ where, data }) => {
        const record = users.get(where.id);
        if (!record) throw prismaError('P2025');
        Object.assign(record, data);
        return { ...record };
      },
      delete: async ({ where }) => {
        const record = users.get(where.id);
        if (!record) throw prismaError('P2025');
        users.delete(where.id);
        for (const [id, s] of students) if (s.user_id === where.id) students.delete(id);
        for (const [id, f] of faculty) if (f.user_id === where.id) faculty.delete(id);
        return { ...record };
      },
    },
    department: {
      findMany: async ({ where } = {}) =>
        [...departments.values()]
          .filter((d) => {
            if (!where?.OR) return true;
            return where.OR.some(
              (c) =>
                (c.name && matchesStringFilter(d.name, c.name)) ||
                (c.code && matchesStringFilter(d.code, c.code)),
            );
          })
          .map((d) => ({
            ...d,
            _count: { courses: [...courses.values()].filter((c) => c.department_id === d.id).length },
          })),
      findUnique: async ({ where }) => {
        const found = where.id
          ? departments.get(where.id)
          : [...departments.values()].find((d) => d.code === where.code);
        if (!found) return null;
        return {
          ...found,
          _count: { courses: [...courses.values()].filter((c) => c.department_id === found.id).length },
        };
      },
      create: async ({ data }) => {
        if ([...departments.values()].some((d) => d.code === data.code)) {
          throw prismaError('P2002', { target: ['code'] });
        }
        const record = { id: crypto.randomUUID(), head_id: null, ...data };
        departments.set(record.id, record);
        return { ...record };
      },
      update: async ({ where, data }) => {
        const record = departments.get(where.id);
        if (!record) throw prismaError('P2025');
        if (data.code && [...departments.values()].some((d) => d.code === data.code && d.id !== record.id)) {
          throw prismaError('P2002', { target: ['code'] });
        }
        Object.assign(record, data);
        return { ...record };
      },
      delete: async ({ where }) => {
        const record = departments.get(where.id);
        if (!record) throw prismaError('P2025');
        departments.delete(where.id);
        return { ...record };
      },
    },
    course: {
      findMany: async ({ where } = {}) =>
        [...courses.values()].map(hydrateCourse).filter((c) => matchCourseWhere(c, where)),
      findUnique: async ({ where }) => {
        const found = where.id
          ? courses.get(where.id)
          : [...courses.values()].find((c) => c.code === where.code);
        return hydrateCourse(found ?? null);
      },
      create: async ({ data }) => {
        if ([...courses.values()].some((c) => c.code === data.code)) {
          throw prismaError('P2002', { target: ['code'] });
        }
        const record = { id: crypto.randomUUID(), ...data };
        courses.set(record.id, record);
        return hydrateCourse(record);
      },
      update: async ({ where, data }) => {
        const record = courses.get(where.id);
        if (!record) throw prismaError('P2025');
        Object.assign(record, data);
        return hydrateCourse(record);
      },
      delete: async ({ where }) => {
        const record = courses.get(where.id);
        if (!record) throw prismaError('P2025');
        courses.delete(where.id);
        return { ...record };
      },
    },
    faculty: {
      findMany: async ({ where } = {}) =>
        [...faculty.values()].map(hydrateFaculty).filter((f) => matchFacultyWhere(f, where)),
      findUnique: async ({ where }) => {
        const found = where.id
          ? faculty.get(where.id)
          : [...faculty.values()].find((f) => f.user_id === where.user_id);
        return hydrateFaculty(found ?? null);
      },
      create: async ({ data }) => {
        const record = { id: crypto.randomUUID(), ...data };
        faculty.set(record.id, record);
        return hydrateFaculty(record);
      },
      update: async ({ where, data }) => {
        const record = faculty.get(where.id);
        if (!record) throw prismaError('P2025');
        Object.assign(record, data);
        return hydrateFaculty(record);
      },
    },
    student: {
      findMany: async ({ where } = {}) =>
        [...students.values()].filter((s) => matchStudentWhere(s, where)).map(hydrateStudent),
      count: async ({ where } = {}) =>
        [...students.values()].filter((s) => matchStudentWhere(s, where)).length,
      findUnique: async ({ where }) => {
        const found = where.id
          ? students.get(where.id)
          : where.user_id
            ? [...students.values()].find((s) => s.user_id === where.user_id)
            : [...students.values()].find((s) => s.roll_no === where.roll_no);
        return hydrateStudent(found ?? null);
      },
      create: async ({ data }) => {
        if ([...students.values()].some((s) => s.roll_no === data.roll_no)) {
          throw prismaError('P2002', { target: ['roll_no'] });
        }
        const record = { id: crypto.randomUUID(), ...data };
        students.set(record.id, record);
        return hydrateStudent(record);
      },
      update: async ({ where, data }) => {
        const record = students.get(where.id);
        if (!record) throw prismaError('P2025');
        Object.assign(record, data);
        return hydrateStudent(record);
      },
    },
    timetable: {
      findMany: async ({ where } = {}) =>
        [...timetable.values()].filter((t) => matchSlotWhere(t, where)).map(hydrateSlot),
      findUnique: async ({ where }) => hydrateSlot(timetable.get(where.id) ?? null),
      create: async ({ data }) => {
        const record = { id: crypto.randomUUID(), ...data };
        timetable.set(record.id, record);
        return hydrateSlot(record);
      },
      update: async ({ where, data }) => {
        const record = timetable.get(where.id);
        if (!record) throw prismaError('P2025');
        Object.assign(record, data);
        return hydrateSlot(record);
      },
      delete: async ({ where }) => {
        const record = timetable.get(where.id);
        if (!record) throw prismaError('P2025');
        timetable.delete(where.id);
        return { ...record };
      },
    },
    auditLog: {
      create: async ({ data }) => {
        const record = { id: crypto.randomUUID(), timestamp: new Date(), ...data };
        auditLogs.push(record);
        return record;
      },
    },
    $transaction: async (fn) => fn(db),
  };

  return db;
};

console.log('\nCampusOne Stage 2 Verification Suite\n');

// 1. Pure conflict detection engine tests
await test('detectTimetableConflicts catches faculty double-booking, room double-booking, allows adjacent slots, and excludes self on update', async () => {
  const existing = [
    {
      id: 'slot-1',
      course_id: 'c1',
      faculty_id: 'fac-1',
      day: 'Monday',
      start_time: '09:00',
      end_time: '10:00',
      room: 'LH-201',
      section: 'A',
      course: { code: 'CS301' },
      faculty: { user: { name: 'Dr. Meera' } },
    },
  ];

  // Faculty overlap (same faculty, different room)
  const facResult = detectTimetableConflicts(
    { faculty_id: 'fac-1', day: 'Monday', start_time: '09:30', end_time: '10:30', room: 'LH-305' },
    existing,
  );
  assert.equal(facResult.hasConflicts, true);
  assert.equal(facResult.conflicts.length, 1);
  assert.equal(facResult.conflicts[0].type, 'faculty');
  assert.ok(facResult.fieldErrors.faculty_id);

  // Room overlap (different faculty, same room case-insensitively)
  const roomResult = detectTimetableConflicts(
    { faculty_id: 'fac-2', day: 'Monday', start_time: '08:30', end_time: '09:15', room: 'lh-201' },
    existing,
  );
  assert.equal(roomResult.hasConflicts, true);
  assert.equal(roomResult.conflicts.length, 1);
  assert.equal(roomResult.conflicts[0].type, 'room');
  assert.ok(roomResult.fieldErrors.room);

  // Both faculty and room overlap simultaneously
  const bothResult = detectTimetableConflicts(
    { faculty_id: 'fac-1', day: 'Monday', start_time: '09:00', end_time: '10:00', room: 'LH-201' },
    existing,
  );
  assert.equal(bothResult.conflicts.length, 2);

  // Adjacent slot (10:00–11:00 after 09:00–10:00) is NOT a conflict
  const adjacent = detectTimetableConflicts(
    { faculty_id: 'fac-1', day: 'Monday', start_time: '10:00', end_time: '11:00', room: 'LH-201' },
    existing,
  );
  assert.equal(adjacent.hasConflicts, false);
  assert.equal(adjacent.conflicts.length, 0);

  // Self-update excluded by excludeId
  const selfUpdate = detectTimetableConflicts(
    { faculty_id: 'fac-1', day: 'Monday', start_time: '09:00', end_time: '10:00', room: 'LH-201' },
    existing,
    'slot-1',
  );
  assert.equal(selfUpdate.hasConflicts, false);
  assert.equal(selfUpdate.conflicts.length, 0);
});

// Build seeded in-memory relational DB + real Express HTTP server
const passwordHash = await hashPassword('CampusOne#2026');

const ids = {
  adminUser: crypto.randomUUID(),
  authorityCseUser: crypto.randomUUID(),
  facultyCseUser: crypto.randomUUID(),
  facultyEceUser: crypto.randomUUID(),
  studentCseAUser: crypto.randomUUID(),
  studentCseBUser: crypto.randomUUID(),
  studentEceAUser: crypto.randomUUID(),
  deptCse: crypto.randomUUID(),
  deptEce: crypto.randomUUID(),
  courseCse1: crypto.randomUUID(),
  courseCse2: crypto.randomUUID(),
  courseEce1: crypto.randomUUID(),
  facultyCse: crypto.randomUUID(),
  facultyEce: crypto.randomUUID(),
  studentCseA: crypto.randomUUID(),
  studentCseB: crypto.randomUUID(),
  studentEceA: crypto.randomUUID(),
};

const db = createStage2Db({
  users: [
    { id: ids.adminUser, name: 'Admin', email: 'admin@campusone.edu', password_hash: passwordHash, role: 'admin', department_scope: 'ALL', status: 'active' },
    { id: ids.authorityCseUser, name: 'HOD CSE', email: 'hod.cse@campusone.edu', password_hash: passwordHash, role: 'authority', department_scope: 'CSE', status: 'active' },
    { id: ids.facultyCseUser, name: 'Dr. Meera', email: 'meera@campusone.edu', password_hash: passwordHash, role: 'faculty', department_scope: 'CSE', status: 'active' },
    { id: ids.facultyEceUser, name: 'Dr. Vikram', email: 'vikram@campusone.edu', password_hash: passwordHash, role: 'faculty', department_scope: 'ECE', status: 'active' },
    { id: ids.studentCseAUser, name: 'Aarav', email: 'aarav@campusone.edu', password_hash: passwordHash, role: 'student', department_scope: 'CSE', status: 'active' },
    { id: ids.studentCseBUser, name: 'Diya', email: 'diya@campusone.edu', password_hash: passwordHash, role: 'student', department_scope: 'CSE', status: 'active' },
    { id: ids.studentEceAUser, name: 'Kabir', email: 'kabir@campusone.edu', password_hash: passwordHash, role: 'student', department_scope: 'ECE', status: 'active' },
  ],
  departments: [
    { id: ids.deptCse, name: 'Computer Science and Engineering', code: 'CSE', head_id: ids.authorityCseUser },
    { id: ids.deptEce, name: 'Electronics and Communication', code: 'ECE', head_id: null },
  ],
  courses: [
    { id: ids.courseCse1, name: 'Operating Systems', code: 'CS301', department_id: ids.deptCse, credits: 4 },
    { id: ids.courseCse2, name: 'Database Systems', code: 'CS302', department_id: ids.deptCse, credits: 4 },
    { id: ids.courseEce1, name: 'Digital Signal Processing', code: 'EC301', department_id: ids.deptEce, credits: 4 },
  ],
  faculty: [
    { id: ids.facultyCse, user_id: ids.facultyCseUser, department: 'CSE', designation: 'Associate Professor' },
    { id: ids.facultyEce, user_id: ids.facultyEceUser, department: 'ECE', designation: 'Assistant Professor' },
  ],
  students: [
    { id: ids.studentCseA, user_id: ids.studentCseAUser, roll_no: 'CSE2026001', course: 'B.Tech CSE', department: 'CSE', year: 3, section: 'A' },
    { id: ids.studentCseB, user_id: ids.studentCseBUser, roll_no: 'CSE2026002', course: 'B.Tech CSE', department: 'CSE', year: 3, section: 'B' },
    { id: ids.studentEceA, user_id: ids.studentEceAUser, roll_no: 'ECE2026001', course: 'B.Tech ECE', department: 'ECE', year: 3, section: 'A' },
  ],
  timetable: [],
});

const requireAuth = createRequireAuth((id) => db.user.findUnique({ where: { id } }));
const apiRouter = createApiRouter({
  authRouter: createAuthRouter(
    createAuthController(createAuthService({ db })),
    requireAuth,
  ),
  departmentRouter: createDepartmentRouter(
    createDepartmentController(createDepartmentService({ db })),
    requireAuth,
  ),
  courseRouter: createCourseRouter(
    createCourseController(createCourseService({ db })),
    requireAuth,
  ),
  studentRouter: createStudentRouter(
    createStudentController(createStudentService({ db })),
    requireAuth,
  ),
  facultyRouter: createFacultyRouter(
    createFacultyController(createFacultyService({ db })),
    requireAuth,
  ),
  timetableRouter: createTimetableRouter(
    createTimetableController(createTimetableService({ db })),
    requireAuth,
  ),
});

const app = createApp({ routes: apiRouter });
const server = await new Promise((resolve) => {
  const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
});
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}/api`;

const tokens = {
  admin: signAccessToken({ id: ids.adminUser, role: 'admin', department_scope: 'ALL' }),
  authorityCse: signAccessToken({ id: ids.authorityCseUser, role: 'authority', department_scope: 'CSE' }),
  facultyCse: signAccessToken({ id: ids.facultyCseUser, role: 'faculty', department_scope: 'CSE' }),
  studentCseA: signAccessToken({ id: ids.studentCseAUser, role: 'student', department_scope: 'CSE' }),
};

const api = async (method, path, { token, body } = {}) => {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  return { status: res.status, json };
};

try {
  // 2. Departments CRUD + RBAC + AuditLog
  let createdDeptId;
  await test('Departments CRUD allows admin writes, blocks non-admin writes, and records AuditLog', async () => {
    const blocked = await api('POST', '/departments', {
      token: tokens.authorityCse,
      body: { name: 'Mechanical Engineering', code: 'ME' },
    });
    assert.equal(blocked.status, 403);

    const created = await api('POST', '/departments', {
      token: tokens.admin,
      body: { name: 'Mechanical Engineering', code: 'me' },
    });
    assert.equal(created.status, 201);
    assert.equal(created.json.data.department.code, 'ME');
    createdDeptId = created.json.data.department.id;

    const dup = await api('POST', '/departments', {
      token: tokens.admin,
      body: { name: 'Mechanical Engineering Duplicate', code: 'ME' },
    });
    assert.equal(dup.status, 409);

    const updated = await api('PATCH', `/departments/${createdDeptId}`, {
      token: tokens.admin,
      body: { name: 'Mechanical & Automation Engineering' },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.json.data.department.name, 'Mechanical & Automation Engineering');

    const removed = await api('DELETE', `/departments/${createdDeptId}`, { token: tokens.admin });
    assert.equal(removed.status, 200);
    assert.ok(db.auditLogs.some((l) => l.action === 'DEPARTMENT_CREATE'));
    assert.ok(db.auditLogs.some((l) => l.action === 'DEPARTMENT_DELETE'));
  });

  // 3. Courses CRUD + RBAC + Authority scoping
  await test('Courses CRUD enforces admin-only writes and department_scope reads for authority', async () => {
    const blocked = await api('POST', '/courses', {
      token: tokens.authorityCse,
      body: { name: 'Compilers', code: 'CS401', department_id: ids.deptCse, credits: 4 },
    });
    assert.equal(blocked.status, 403);

    const created = await api('POST', '/courses', {
      token: tokens.admin,
      body: { name: 'Compiler Design', code: 'cs401', department_id: ids.deptCse, credits: 4 },
    });
    assert.equal(created.status, 201);
    assert.equal(created.json.data.course.code, 'CS401');

    const authorityList = await api('GET', '/courses', { token: tokens.authorityCse });
    assert.equal(authorityList.status, 200);
    assert.ok(authorityList.json.data.courses.every((c) => c.department.code === 'CSE'));

    const adminList = await api('GET', '/courses', { token: tokens.admin });
    assert.ok(adminList.json.data.courses.some((c) => c.department.code === 'ECE'));
  });

  // 4. Faculty CRUD + RBAC
  await test('Faculty CRUD enforces admin-only writes and department_scope filtering', async () => {
    const blocked = await api('POST', '/faculty', {
      token: tokens.authorityCse,
      body: {
        name: 'Prof. New',
        email: 'new.prof@campusone.edu',
        password: 'Password#123',
        department: 'CSE',
        designation: 'Professor',
      },
    });
    assert.equal(blocked.status, 403);

    const created = await api('POST', '/faculty', {
      token: tokens.admin,
      body: {
        name: 'Prof. Ananya Roy',
        email: 'ananya.roy@campusone.edu',
        password: 'Password#123',
        department: 'CSE',
        designation: 'Professor',
      },
    });
    assert.equal(created.status, 201);
    assert.equal(created.json.data.faculty.user.role, 'faculty');

    const authorityList = await api('GET', '/faculty', { token: tokens.authorityCse });
    assert.equal(authorityList.status, 200);
    assert.ok(authorityList.json.data.faculty.every((f) => f.department === 'CSE'));
  });

  // 5. Timetable CRUD + Conflict Detection + RBAC + AuditLog
  let slotCseId;
  await test('Timetable CRUD creates slots, enforces conflict detection (409), allows adjacent slots, and enforces department_scope', async () => {
    // Authority (CSE) creates a CSE slot -> 201
    const created = await api('POST', '/timetable', {
      token: tokens.authorityCse,
      body: {
        course_id: ids.courseCse1,
        faculty_id: ids.facultyCse,
        day: 'Monday',
        start_time: '09:00',
        end_time: '10:00',
        room: 'LH-201',
        section: 'A',
      },
    });
    assert.equal(created.status, 201);
    slotCseId = created.json.data.slot.id;

    // Authority (CSE) trying to schedule an ECE course -> 403
    const crossDept = await api('POST', '/timetable', {
      token: tokens.authorityCse,
      body: {
        course_id: ids.courseEce1,
        faculty_id: ids.facultyEce,
        day: 'Monday',
        start_time: '11:00',
        end_time: '12:00',
        room: 'LH-401',
        section: 'A',
      },
    });
    assert.equal(crossDept.status, 403);

    // Faculty double-booking -> 409 CONFLICT
    const facConflict = await api('POST', '/timetable', {
      token: tokens.authorityCse,
      body: {
        course_id: ids.courseCse2,
        faculty_id: ids.facultyCse,
        day: 'Monday',
        start_time: '09:30',
        end_time: '10:30',
        room: 'LH-202',
        section: 'B',
      },
    });
    assert.equal(facConflict.status, 409);
    assert.equal(facConflict.json.error.code, 'CONFLICT');
    assert.ok(facConflict.json.error.details.conflicts.some((c) => c.type === 'faculty'));

    // Room double-booking (case-insensitive) -> 409 CONFLICT
    const roomConflict = await api('POST', '/timetable', {
      token: tokens.admin,
      body: {
        course_id: ids.courseEce1,
        faculty_id: ids.facultyEce,
        day: 'Monday',
        start_time: '09:15',
        end_time: '10:15',
        room: 'lh-201',
        section: 'A',
      },
    });
    assert.equal(roomConflict.status, 409);
    assert.ok(roomConflict.json.error.details.conflicts.some((c) => c.type === 'room'));

    // Adjacent slot (10:00-11:00) in same room & faculty -> 201 OK
    const adjacent = await api('POST', '/timetable', {
      token: tokens.authorityCse,
      body: {
        course_id: ids.courseCse2,
        faculty_id: ids.facultyCse,
        day: 'Monday',
        start_time: '10:00',
        end_time: '11:00',
        room: 'LH-201',
        section: 'A',
      },
    });
    assert.equal(adjacent.status, 201);

    // Self-update without false conflict -> 200 OK
    const selfUpdate = await api('PATCH', `/timetable/${slotCseId}`, {
      token: tokens.authorityCse,
      body: { room: 'LH-201', start_time: '09:00', end_time: '10:00' },
    });
    assert.equal(selfUpdate.status, 200);

    // Invalid time range -> 422 VALIDATION_ERROR
    const invalidRange = await api('POST', '/timetable', {
      token: tokens.admin,
      body: {
        course_id: ids.courseEce1,
        faculty_id: ids.facultyEce,
        day: 'Tuesday',
        start_time: '12:00',
        end_time: '11:00',
        room: 'LH-401',
        section: 'A',
      },
    });
    assert.equal(invalidRange.status, 422);

    // Admin schedules an ECE slot for isolation tests
    const eceSlot = await api('POST', '/timetable', {
      token: tokens.admin,
      body: {
        course_id: ids.courseEce1,
        faculty_id: ids.facultyEce,
        day: 'Tuesday',
        start_time: '09:00',
        end_time: '10:00',
        room: 'LH-401',
        section: 'A',
      },
    });
    assert.equal(eceSlot.status, 201);

    // Student read-only own schedule (CSE section A only) and write forbidden
    const studentView = await api('GET', '/timetable', { token: tokens.studentCseA });
    assert.equal(studentView.status, 200);
    assert.equal(studentView.json.data.slots.length, 2);
    assert.ok(studentView.json.data.slots.every((s) => s.course.department.code === 'CSE' && s.section === 'A'));

    const studentWrite = await api('DELETE', `/timetable/${slotCseId}`, { token: tokens.studentCseA });
    assert.equal(studentWrite.status, 403);

    // Faculty read-only own teaching schedule and write forbidden
    const facultyView = await api('GET', '/timetable', { token: tokens.facultyCse });
    assert.equal(facultyView.status, 200);
    assert.ok(facultyView.json.data.slots.every((s) => s.faculty_id === ids.facultyCse));

    const facultyWrite = await api('POST', '/timetable', {
      token: tokens.facultyCse,
      body: {
        course_id: ids.courseCse1,
        faculty_id: ids.facultyCse,
        day: 'Wednesday',
        start_time: '09:00',
        end_time: '10:00',
        room: 'LH-201',
        section: 'A',
      },
    });
    assert.equal(facultyWrite.status, 403);

    assert.ok(db.auditLogs.some((l) => l.action === 'TIMETABLE_CREATE'));
    assert.ok(db.auditLogs.some((l) => l.action === 'TIMETABLE_UPDATE'));
  });

  // 6. Students CRUD + strict role isolation (own record, faculty assigned classes, authority scope)
  await test('Students CRUD enforces student own-only, faculty assigned-classes-only, and authority department_scope isolation', async () => {
    // Student reads only self
    const selfList = await api('GET', '/students', { token: tokens.studentCseA });
    assert.equal(selfList.status, 200);
    assert.equal(selfList.json.data.students.length, 1);
    assert.equal(selfList.json.data.students[0].id, ids.studentCseA);

    const otherStudent = await api('GET', `/students/${ids.studentCseB}`, { token: tokens.studentCseA });
    assert.equal(otherStudent.status, 403);

    // Faculty (assigned only to CSE Section A via timetable) sees ONLY CSE Section A students!
    const facultyStudents = await api('GET', '/students', { token: tokens.facultyCse });
    assert.equal(facultyStudents.status, 200);
    assert.equal(facultyStudents.json.data.students.length, 1);
    assert.equal(facultyStudents.json.data.students[0].id, ids.studentCseA);

    // Authority (CSE) sees only CSE students, can create CSE student, blocked on ECE student
    const authorityStudents = await api('GET', '/students', { token: tokens.authorityCse });
    assert.equal(authorityStudents.status, 200);
    assert.ok(authorityStudents.json.data.students.every((s) => s.department === 'CSE'));

    const authorityCrossDeptRead = await api('GET', `/students/${ids.studentEceA}`, {
      token: tokens.authorityCse,
    });
    assert.equal(authorityCrossDeptRead.status, 403);

    const authorityCrossDeptCreate = await api('POST', '/students', {
      token: tokens.authorityCse,
      body: {
        name: 'Blocked Student',
        email: 'blocked@campusone.edu',
        password: 'Password#123',
        roll_no: 'ECE2026999',
        course: 'B.Tech ECE',
        department: 'ECE',
        year: 1,
        section: 'A',
      },
    });
    assert.equal(authorityCrossDeptCreate.status, 403);

    const authorityCreateCse = await api('POST', '/students', {
      token: tokens.authorityCse,
      body: {
        name: 'Riya Gupta',
        email: 'riya.gupta@campusone.edu',
        password: 'Password#123',
        roll_no: 'CSE2026099',
        course: 'B.Tech CSE',
        department: 'CSE',
        year: 2,
        section: 'A',
      },
    });
    assert.equal(authorityCreateCse.status, 201);
    assert.ok(db.auditLogs.some((l) => l.action === 'STUDENT_CREATE'));
  });

  console.log(`\nAll ${passed} Stage 2 verification checks passed!\n`);
} finally {
  server.close();
}
