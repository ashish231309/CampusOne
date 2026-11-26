export const ROLES = Object.freeze({
  STUDENT: 'student',
  FACULTY: 'faculty',
  AUTHORITY: 'authority',
  ADMIN: 'admin',
});

export const ALL_ROLES = Object.freeze(Object.values(ROLES));

export const USER_STATUS = Object.freeze({
  ACTIVE: 'active',
  BLOCKED: 'blocked',
});

export const DEPARTMENT_SCOPE_ALL = 'ALL';
