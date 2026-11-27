import { describe, expect, test } from '@jest/globals';

import { ROLES } from '../src/constants/roles.js';
import {
  buildDepartmentScopeFilter,
  hasDepartmentAccess,
  requireDepartmentScope,
  requireRoles,
} from '../src/middleware/rbac.js';
import { hashPassword, verifyPassword } from '../src/utils/password.js';
import {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from '../src/utils/token.js';

describe('Authentication Crypto & RBAC Guards', () => {
  test('bcrypt hashes passwords uniquely and verifies matching plaintext only', async () => {
    const hashA = await hashPassword('CampusOne@123');
    const hashB = await hashPassword('CampusOne@123');
    expect(hashA).not.toBe('CampusOne@123');
    expect(hashA).not.toBe(hashB);
    expect(await verifyPassword('CampusOne@123', hashA)).toBe(true);
    expect(await verifyPassword('WrongPass@999', hashA)).toBe(false);
  });

  test('JWT access and refresh tokens enforce separate signing secrets & claims', () => {
    const user = { id: 'usr_01', role: ROLES.FACULTY, department_scope: null };
    const access = signAccessToken(user);
    const { token: refresh, familyId } = signRefreshToken({
      userId: user.id,
      familyId: 'fam_01',
    });

    const decodedAccess = verifyAccessToken(access);
    expect(decodedAccess.sub).toBe('usr_01');
    expect(decodedAccess.role).toBe(ROLES.FACULTY);

    const decodedRefresh = verifyRefreshToken(refresh);
    expect(decodedRefresh.sub).toBe('usr_01');
    expect(decodedRefresh.familyId).toBe(familyId);

    // Cross-verification across secrets must fail
    expect(() => verifyAccessToken(refresh)).toThrow();
    expect(() => verifyRefreshToken(access)).toThrow();
  });

  test('requireRoles enforces default-deny when unauthenticated or mismatched role', () => {
    const guard = requireRoles(ROLES.ADMIN, ROLES.AUTHORITY);

    let unauthErr = null;
    guard({}, {}, (err) => {
      unauthErr = err;
    });
    expect(unauthErr?.statusCode).toBe(401);

    let forbiddenErr = null;
    guard({ user: { role: ROLES.STUDENT } }, {}, (err) => {
      forbiddenErr = err;
    });
    expect(forbiddenErr?.statusCode).toBe(403);

    let allowedErr = 'unset';
    guard({ user: { role: ROLES.ADMIN } }, {}, (err) => {
      allowedErr = err;
    });
    expect(allowedErr).toBeUndefined();
  });

  test('requireDepartmentScope and scope helpers isolate authority departments while allowing ALL & admin', async () => {
    expect(hasDepartmentAccess({ role: ROLES.ADMIN }, 'ECE')).toBe(true);
    expect(hasDepartmentAccess({ role: ROLES.AUTHORITY, department_scope: 'ALL' }, 'ME')).toBe(true);
    expect(hasDepartmentAccess({ role: ROLES.AUTHORITY, department_scope: 'CSE' }, 'CSE')).toBe(true);
    expect(hasDepartmentAccess({ role: ROLES.AUTHORITY, department_scope: 'CSE' }, 'ECE')).toBe(false);

    expect(
      buildDepartmentScopeFilter({ role: ROLES.AUTHORITY, department_scope: 'CSE' }),
    ).toEqual({ department: { equals: 'CSE', mode: 'insensitive' } });
    expect(
      buildDepartmentScopeFilter({ role: ROLES.AUTHORITY, department_scope: 'ALL' }),
    ).toEqual({});

    const guard = requireDepartmentScope((req) => req.targetDept);
    await expect(
      guard(
        { user: { role: ROLES.AUTHORITY, department_scope: 'CSE' }, targetDept: 'ECE' },
        {},
        () => {},
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
  });
});
