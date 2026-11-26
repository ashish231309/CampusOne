import { ALL_ROLES, DEPARTMENT_SCOPE_ALL, ROLES } from '../constants/roles.js';
import { ApiError } from '../utils/ApiError.js';

const normaliseDepartment = (value) => String(value ?? '').trim().toUpperCase();

export const isAllDepartmentScope = (user) => {
  if (!user) return false;
  if (user.role === ROLES.ADMIN) return true;
  if (user.role !== ROLES.AUTHORITY) return false;
  return normaliseDepartment(user.department_scope) === DEPARTMENT_SCOPE_ALL;
};

/**
 * Checks whether a signed-in user is allowed to act on a given department.
 * - admin: unrestricted
 * - authority with department_scope === 'ALL': unrestricted
 * - authority with specific department_scope: must match targetDepartment
 * - other roles: denied unless handled by role-specific ownership checks
 */
export const hasDepartmentAccess = (user, targetDepartment) => {
  if (!user) return false;
  if (user.role === ROLES.ADMIN) return true;
  if (user.role !== ROLES.AUTHORITY) return false;

  const scope = normaliseDepartment(user.department_scope);
  if (!scope) return false;
  if (scope === DEPARTMENT_SCOPE_ALL) return true;

  if (!targetDepartment) return true;
  return scope === normaliseDepartment(targetDepartment);
};

/**
 * Returns a Prisma `where` fragment for department-scoped queries, or `{}`
 * when the caller has unrestricted campus-wide visibility.
 */
export const buildDepartmentScopeFilter = (user, field = 'department') => {
  if (!user) {
    throw ApiError.unauthorized('Authentication is required.');
  }
  if (isAllDepartmentScope(user)) {
    return {};
  }
  if (user.role === ROLES.AUTHORITY) {
    const scope = String(user.department_scope ?? '').trim();
    if (!scope) {
      throw ApiError.forbidden('Your authority account is not assigned to a department scope.');
    }
    return {
      [field]: {
        equals: scope,
        mode: 'insensitive',
      },
    };
  }
  return {};
};

/**
 * Default-deny RBAC guard. Every protected route must declare its allowed roles
 * explicitly; passing an empty list always denies access.
 *
 * When `authority` is permitted, the user must carry a valid `department_scope`
 * (either a department code/name or `'ALL'`).
 */
export const requireRoles = (...allowedRoles) => {
  const validAllowed = allowedRoles.filter((role) => ALL_ROLES.includes(role));

  return (req, _res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication is required to access this resource.'));
    }

    if (validAllowed.length === 0 || !validAllowed.includes(req.user.role)) {
      return next(
        ApiError.forbidden('You do not have permission to access this resource.', {
          requiredRoles: validAllowed,
          currentRole: req.user.role,
        }),
      );
    }

    if (req.user.role === ROLES.AUTHORITY && !String(req.user.department_scope ?? '').trim()) {
      return next(
        ApiError.forbidden(
          'Your authority account does not have an assigned department scope. Contact an administrator.',
        ),
      );
    }

    return next();
  };
};

/**
 * Enforces department scoping on authority accounts when a route targets a
 * specific department (resolved synchronously or asynchronously from `req`).
 * Admin accounts bypass department scoping automatically.
 */
export const requireDepartmentScope = (resolveTargetDepartment) => async (req, _res, next) => {
  if (!req.user) {
    throw ApiError.unauthorized('Authentication is required to access this resource.');
  }

  if (req.user.role === ROLES.ADMIN) {
    return next();
  }

  if (req.user.role !== ROLES.AUTHORITY) {
    return next();
  }

  const scope = String(req.user.department_scope ?? '').trim();
  if (!scope) {
    throw ApiError.forbidden(
      'Your authority account does not have an assigned department scope. Contact an administrator.',
    );
  }

  if (normaliseDepartment(scope) === DEPARTMENT_SCOPE_ALL) {
    req.departmentScope = DEPARTMENT_SCOPE_ALL;
    return next();
  }

  req.departmentScope = scope;

  if (typeof resolveTargetDepartment === 'function') {
    const targetDepartment = await resolveTargetDepartment(req);
    if (targetDepartment && !hasDepartmentAccess(req.user, targetDepartment)) {
      throw ApiError.forbidden(
        'This resource belongs to a different department outside your assigned scope.',
      );
    }
  }

  return next();
};
