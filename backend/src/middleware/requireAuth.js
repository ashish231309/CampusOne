import { prisma } from '../config/prisma.js';
import { USER_STATUS } from '../constants/roles.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyAccessToken } from '../utils/token.js';

const readBearerToken = (req) => {
  const header = req.headers.authorization ?? '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
};

const defaultFindUserById = (userId) =>
  prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      department_scope: true,
      status: true,
      created_at: true,
      student_profile: {
        select: {
          id: true,
          roll_no: true,
          year: true,
          course: true,
          section: true,
          department: true,
        },
      },
      faculty_profile: {
        select: {
          id: true,
          department: true,
          designation: true,
        },
      },
    },
  });

/**
 * Factory allowing dependency injection in unit tests while defaulting to the
 * shared Prisma client in runtime routes.
 */
export const createRequireAuth = (findUserById = defaultFindUserById) => async (req, _res, next) => {
  const token = readBearerToken(req);
  if (!token) {
    throw ApiError.unauthorized('Authentication is required to access this resource.');
  }

  const payload = verifyAccessToken(token);
  const user = await findUserById(payload.sub);

  if (!user) {
    throw ApiError.unauthorized('This account no longer exists. Please sign in again.');
  }

  if (user.status !== USER_STATUS.ACTIVE) {
    throw ApiError.forbidden('This account has been blocked. Contact an administrator.');
  }

  req.user = user;
  req.auth = {
    userId: user.id,
    role: user.role,
    department_scope: user.department_scope ?? null,
  };

  next();
};

export const requireAuth = createRequireAuth();
