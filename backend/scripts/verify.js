import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import express from 'express';
import { Prisma } from '@prisma/client';

process.env.NODE_ENV = 'test';

const { createApp } = await import('../src/app.js');
const { createAuthController } = await import('../src/controllers/authController.js');
const { createRequireAuth } = await import('../src/middleware/requireAuth.js');
const {
  buildDepartmentScopeFilter,
  hasDepartmentAccess,
  requireDepartmentScope,
  requireRoles,
} = await import('../src/middleware/rbac.js');
const { errorHandler } = await import('../src/middleware/errorHandler.js');
const { createAuthRouter } = await import('../src/routes/authRoutes.js');
const { createApiRouter } = await import('../src/routes/index.js');
const { writeAuditLog } = await import('../src/services/auditLogService.js');
const { createAuthService } = await import('../src/services/authService.js');
const { hashPassword, verifyPassword } = await import('../src/utils/password.js');
const { signAccessToken, signRefreshToken, verifyAccessToken, verifyRefreshToken } = await import(
  '../src/utils/token.js'
);

let passed = 0;
const test = async (name, fn) => {
  await fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
};

const createInMemoryDb = (seedUsers) => {
  const users = new Map(seedUsers.map((u) => [u.id, { ...u }]));
  const refreshTokens = new Map();
  const auditLogs = [];

  const db = {
    auditLogs,
    user: {
      findUnique: async ({ where }) => {
        if (where.id) return users.get(where.id) ?? null;
        if (where.email) {
          return [...users.values()].find((u) => u.email === where.email) ?? null;
        }
        return null;
      },
    },
    refreshToken: {
      create: async ({ data }) => {
        const record = {
          id: crypto.randomUUID(),
          revoked_at: null,
          replaced_by_id: null,
          created_at: new Date(),
          ...data,
        };
        refreshTokens.set(record.id, record);
        return record;
      },
      findUnique: async ({ where, include }) => {
        const found = [...refreshTokens.values()].find((r) => r.token_hash === where.token_hash);
        if (!found) return null;
        if (include?.user) {
          return { ...found, user: users.get(found.user_id) ?? null };
        }
        return { ...found };
      },
      update: async ({ where, data }) => {
        const record = refreshTokens.get(where.id);
        if (!record) throw Object.assign(new Error('Not found'), { name: 'PrismaClientKnownRequestError', code: 'P2025' });
        Object.assign(record, data);
        return { ...record };
      },
      updateMany: async ({ where, data }) => {
        let count = 0;
        for (const record of refreshTokens.values()) {
          const matchesFamily = where.family_id === undefined || record.family_id === where.family_id;
          const matchesUser = where.user_id === undefined || record.user_id === where.user_id;
          const matchesRevoked = where.revoked_at === undefined || record.revoked_at === where.revoked_at;
          if (matchesFamily && matchesUser && matchesRevoked) {
            Object.assign(record, data);
            count += 1;
          }
        }
        return { count };
      },
    },
    auditLog: {
      create: async ({ data }) => {
        const row = { id: crypto.randomUUID(), created_at: new Date(), ...data };
        auditLogs.push(row);
        return row;
      },
    },
    $transaction: async (callback) => callback(db),
  };

  return db;
};

console.log('Running CampusOne Stage 1 verification suite...\n');

// 1. Prisma schema models
await test('Prisma generated client exposes all 18 core models plus RefreshToken', async () => {
  const expectedModels = [
    'User',
    'RefreshToken',
    'Student',
    'Faculty',
    'Department',
    'Course',
    'Timetable',
    'Device',
    'Event',
    'Attendance',
    'Exam',
    'Result',
    'Fee',
    'Fine',
    'Notice',
    'DisciplinaryLog',
    'Assessment',
    'AssessmentAttempt',
    'AuditLog',
  ];

  const actualModels = Object.keys(Prisma.ModelName);
  for (const model of expectedModels) {
    assert.ok(actualModels.includes(model), `Missing Prisma model: ${model}`);
  }
});

// 2. Password & JWT utilities
await test('bcrypt password hashing and verification work securely', async () => {
  const hash = await hashPassword('CampusOne@123');
  assert.notEqual(hash, 'CampusOne@123');
  assert.equal(await verifyPassword('CampusOne@123', hash), true);
  assert.equal(await verifyPassword('WrongPassword', hash), false);
});

await test('JWT access and refresh tokens use separate signing secrets and claims', async () => {
  const access = signAccessToken({ id: 'u1', role: 'authority', department_scope: 'CSE' });
  const refresh = signRefreshToken({ userId: 'u1' });

  const accessPayload = verifyAccessToken(access);
  assert.equal(accessPayload.sub, 'u1');
  assert.equal(accessPayload.role, 'authority');
  assert.equal(accessPayload.department_scope, 'CSE');

  const refreshPayload = verifyRefreshToken(refresh.token);
  assert.equal(refreshPayload.sub, 'u1');
  assert.ok(refreshPayload.familyId);

  assert.throws(() => verifyRefreshToken(access));
  assert.throws(() => verifyAccessToken(refresh.token));
});

// 3. AuditLog helper
await test('writeAuditLog supports transactional Prisma clients', async () => {
  const rows = [];
  const fakeTx = {
    auditLog: {
      create: async ({ data }) => {
        const created = { id: 'audit-1', ...data };
        rows.push(created);
        return created;
      },
    },
  };

  const entry = await writeAuditLog({
    actorUserId: 'admin-1',
    action: 'TEST_ACTION',
    targetType: 'User',
    targetId: 'student-1',
    details: { reason: 'verification' },
    tx: fakeTx,
  });

  assert.equal(entry.id, 'audit-1');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].action, 'TEST_ACTION');
});

// 4. Full HTTP integration tests for Auth, Validation, RBAC, Error Handler
const passwordHash = await hashPassword('CampusOne@123');
const seedUsers = [
  {
    id: 'user-admin',
    name: 'Admin One',
    email: 'admin@campusone.edu',
    password_hash: passwordHash,
    role: 'admin',
    department_scope: null,
    status: 'active',
    created_at: new Date(),
  },
  {
    id: 'user-hod-cse',
    name: 'HOD CSE',
    email: 'hod.cse@campusone.edu',
    password_hash: passwordHash,
    role: 'authority',
    department_scope: 'CSE',
    status: 'active',
    created_at: new Date(),
  },
  {
    id: 'user-registrar',
    name: 'Registrar',
    email: 'registrar@campusone.edu',
    password_hash: passwordHash,
    role: 'authority',
    department_scope: 'ALL',
    status: 'active',
    created_at: new Date(),
  },
  {
    id: 'user-hod-unscoped',
    name: 'Unscoped Authority',
    email: 'unscoped@campusone.edu',
    password_hash: passwordHash,
    role: 'authority',
    department_scope: null,
    status: 'active',
    created_at: new Date(),
  },
  {
    id: 'user-student',
    name: 'Student One',
    email: 'student@campusone.edu',
    password_hash: passwordHash,
    role: 'student',
    department_scope: null,
    status: 'active',
    created_at: new Date(),
  },
  {
    id: 'user-blocked',
    name: 'Blocked Student',
    email: 'blocked@campusone.edu',
    password_hash: passwordHash,
    role: 'student',
    department_scope: null,
    status: 'blocked',
    created_at: new Date(),
  },
];

const db = createInMemoryDb(seedUsers);
const authService = createAuthService({
  db,
  audit: (payload) => writeAuditLog({ ...payload, tx: db }),
});
const requireAuth = createRequireAuth((id) => db.user.findUnique({ where: { id } }));
const authRouter = createAuthRouter(createAuthController(authService), requireAuth);

// Temporary verification-only RBAC probe routes (not mounted in production app)
const probeRouter = express.Router();
probeRouter.get('/default-deny', requireAuth, requireRoles(), (_req, res) => res.json({ ok: true }));
probeRouter.get('/admin-only', requireAuth, requireRoles('admin'), (_req, res) => res.json({ ok: true }));
probeRouter.get(
  '/dept/:dept',
  requireAuth,
  requireRoles('authority', 'admin'),
  requireDepartmentScope((req) => req.params.dept),
  (req, res) => res.json({ ok: true, departmentScope: req.departmentScope ?? null }),
);

const apiRouter = createApiRouter({ authRouter });
apiRouter.use('/_probe', probeRouter);

const app = createApp({ routes: apiRouter });
const server = await new Promise((resolve) => {
  const s = app.listen(0, '127.0.0.1', () => resolve(s));
});
const baseUrl = `http://127.0.0.1:${server.address().port}/api`;

try {
  await test('Zod validation rejects invalid login payload with 422 field details', async () => {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email', password: '' }),
    });
    const body = await res.json();
    assert.equal(res.status, 422);
    assert.equal(body.success, false);
    assert.equal(body.error.code, 'VALIDATION_ERROR');
    assert.ok(body.error.details.email);
    assert.ok(body.error.details.password);
  });

  await test('Malformed JSON is handled cleanly by global error handler (400)', async () => {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"bad json',
    });
    const body = await res.json();
    assert.equal(res.status, 400);
    assert.equal(body.error.code, 'BAD_REQUEST');
  });

  await test('Blocked users are denied sign-in with 403 and audited', async () => {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'blocked@campusone.edu', password: 'CampusOne@123' }),
    });
    assert.equal(res.status, 403);
    assert.ok(db.auditLogs.some((l) => l.action === 'AUTH_LOGIN_BLOCKED'));
  });

  await test('Web login issues access token + httpOnly refresh cookie, rotates on refresh, and detects replay', async () => {
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'hod.cse@campusone.edu', password: 'CampusOne@123' }),
    });
    const loginBody = await loginRes.json();
    assert.equal(loginRes.status, 200);
    assert.ok(loginBody.data.accessToken);
    assert.equal(loginBody.data.refreshToken, undefined);
    assert.equal(loginBody.data.user.department_scope, 'CSE');

    const cookie1 = loginRes.headers.get('set-cookie');
    assert.ok(cookie1 && cookie1.includes('HttpOnly'), 'Expected HttpOnly refresh cookie');
    const cookiePair1 = cookie1.split(';')[0];

    // /me with access token
    const meRes = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${loginBody.data.accessToken}` },
    });
    const meBody = await meRes.json();
    assert.equal(meRes.status, 200);
    assert.equal(meBody.data.user.email, 'hod.cse@campusone.edu');

    // Refresh rotates cookie
    const refreshRes = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: cookiePair1, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const refreshBody = await refreshRes.json();
    assert.equal(refreshRes.status, 200);
    assert.ok(refreshBody.data.accessToken);
    const cookie2 = refreshRes.headers.get('set-cookie');
    const cookiePair2 = cookie2.split(';')[0];
    assert.notEqual(cookiePair1, cookiePair2);

    // Replaying old cookie1 must fail with 401 and revoke the entire family (including cookie2)
    const replayRes = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: cookiePair1, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(replayRes.status, 401);
    assert.ok(db.auditLogs.some((l) => l.action === 'AUTH_REFRESH_REUSE_DETECTED'));

    const postRevokeRes = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: cookiePair2, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(postRevokeRes.status, 401);
  });

  await test('Mobile login returns refresh token for secure storage and supports body-based refresh + logout', async () => {
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Client-Type': 'mobile' },
      body: JSON.stringify({ email: 'student@campusone.edu', password: 'CampusOne@123' }),
    });
    const loginBody = await loginRes.json();
    assert.equal(loginRes.status, 200);
    assert.ok(loginBody.data.refreshToken);
    assert.equal(loginRes.headers.get('set-cookie'), null);

    const refreshRes = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Client-Type': 'mobile' },
      body: JSON.stringify({ refreshToken: loginBody.data.refreshToken }),
    });
    const refreshBody = await refreshRes.json();
    assert.equal(refreshRes.status, 200);
    assert.ok(refreshBody.data.refreshToken);
    assert.notEqual(refreshBody.data.refreshToken, loginBody.data.refreshToken);

    const logoutRes = await fetch(`${baseUrl}/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: refreshBody.data.refreshToken }),
    });
    assert.equal(logoutRes.status, 200);
    assert.ok(db.auditLogs.some((l) => l.action === 'AUTH_LOGOUT'));
  });

  await test('RBAC enforces default-deny, role separation, and authority department_scope', async () => {
    const adminToken = signAccessToken(seedUsers[0]);
    const hodCseToken = signAccessToken(seedUsers[1]);
    const registrarToken = signAccessToken(seedUsers[2]);
    const unscopedToken = signAccessToken(seedUsers[3]);
    const studentToken = signAccessToken(seedUsers[4]);

    // Default deny rejects even admin
    const denyRes = await fetch(`${baseUrl}/_probe/default-deny`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(denyRes.status, 403);

    // Student rejected from admin-only
    const studentAdminRes = await fetch(`${baseUrl}/_probe/admin-only`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(studentAdminRes.status, 403);

    // Admin allowed on admin-only
    const adminOkRes = await fetch(`${baseUrl}/_probe/admin-only`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminOkRes.status, 200);

    // Authority without department_scope is denied
    const unscopedRes = await fetch(`${baseUrl}/_probe/dept/CSE`, {
      headers: { Authorization: `Bearer ${unscopedToken}` },
    });
    assert.equal(unscopedRes.status, 403);

    // HOD CSE allowed on CSE, denied on ECE
    const hodCseOk = await fetch(`${baseUrl}/_probe/dept/CSE`, {
      headers: { Authorization: `Bearer ${hodCseToken}` },
    });
    assert.equal(hodCseOk.status, 200);

    const hodCseDenied = await fetch(`${baseUrl}/_probe/dept/ECE`, {
      headers: { Authorization: `Bearer ${hodCseToken}` },
    });
    assert.equal(hodCseDenied.status, 403);

    // Registrar (department_scope = ALL) allowed on ECE
    const registrarOk = await fetch(`${baseUrl}/_probe/dept/ECE`, {
      headers: { Authorization: `Bearer ${registrarToken}` },
    });
    assert.equal(registrarOk.status, 200);

    // Direct helper assertions
    assert.equal(hasDepartmentAccess(seedUsers[1], 'CSE'), true);
    assert.equal(hasDepartmentAccess(seedUsers[1], 'ECE'), false);
    assert.equal(hasDepartmentAccess(seedUsers[2], 'ECE'), true);
    assert.deepEqual(buildDepartmentScopeFilter(seedUsers[2]), {});
    assert.deepEqual(buildDepartmentScopeFilter(seedUsers[1]), {
      department: { equals: 'CSE', mode: 'insensitive' },
    });
  });

  await test('Global error handler maps Prisma errors to proper HTTP statuses', async () => {
    const capture = (err) => {
      let status = null;
      let json = null;
      const res = {
        status(code) {
          status = code;
          return this;
        },
        json(payload) {
          json = payload;
          return this;
        },
      };
      errorHandler(err, { method: 'POST', originalUrl: '/api/test' }, res, () => {});
      return { status, json };
    };

    const dup = capture({
      name: 'PrismaClientKnownRequestError',
      code: 'P2002',
      meta: { target: ['email'] },
    });
    assert.equal(dup.status, 409);
    assert.equal(dup.json.error.code, 'CONFLICT');

    const missing = capture({ name: 'PrismaClientKnownRequestError', code: 'P2025' });
    assert.equal(missing.status, 404);

    const dbDown = capture({ name: 'PrismaClientInitializationError', message: "Can't reach database server" });
    assert.equal(dbDown.status, 503);
    assert.equal(dbDown.json.error.code, 'DATABASE_UNAVAILABLE');
  });

  await test('Unknown route returns uniform 404 envelope', async () => {
    const res = await fetch(`${baseUrl}/does-not-exist`);
    const body = await res.json();
    assert.equal(res.status, 404);
    assert.equal(body.success, false);
    assert.equal(body.error.code, 'NOT_FOUND');
  });
} finally {
  await new Promise((resolve) => server.close(resolve));
}

console.log(`\nAll ${passed} Stage 1 checks passed.`);
