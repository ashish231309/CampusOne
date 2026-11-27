import { prisma } from '../config/prisma.js';
import { USER_STATUS } from '../constants/roles.js';
import { ApiError } from '../utils/ApiError.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/token.js';
import { safeWriteAuditLog } from './auditLogService.js';

const USER_PUBLIC_SELECT = {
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
};

export const serialiseUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  department_scope: user.department_scope ?? null,
  status: user.status,
  created_at: user.created_at,
  student_profile: user.student_profile ?? null,
  faculty_profile: user.faculty_profile ?? null,
});

export const createAuthService = ({ db = prisma, audit = safeWriteAuditLog } = {}) => {
  const login = async ({ email, password, userAgent = null, ipAddress = null }) => {
    const normalisedEmail = String(email).trim().toLowerCase();

    const user = await db.user.findUnique({
      where: { email: normalisedEmail },
      select: {
        ...USER_PUBLIC_SELECT,
        password_hash: true,
      },
    });

    if (!user) {
      await audit({
        actorUserId: null,
        action: 'AUTH_LOGIN_FAILED',
        targetType: 'User',
        details: { email: normalisedEmail, reason: 'invalid_credentials', ipAddress },
      });
      throw ApiError.unauthorized('Invalid email address or password.');
    }

    if (user.status !== USER_STATUS.ACTIVE) {
      await audit({
        actorUserId: user.id,
        action: 'AUTH_LOGIN_BLOCKED',
        targetType: 'User',
        targetId: user.id,
        details: { reason: 'account_blocked', ipAddress },
      });
      throw ApiError.forbidden('This account has been blocked. Contact an administrator.');
    }

    const passwordMatches = await verifyPassword(password, user.password_hash);
    if (!passwordMatches) {
      await audit({
        actorUserId: user.id,
        action: 'AUTH_LOGIN_FAILED',
        targetType: 'User',
        targetId: user.id,
        details: { reason: 'invalid_password', ipAddress },
      });
      throw ApiError.unauthorized('Invalid email address or password.');
    }

    const accessToken = signAccessToken(user);
    const refresh = signRefreshToken({ userId: user.id });

    await db.refreshToken.create({
      data: {
        user_id: user.id,
        token_hash: hashToken(refresh.token),
        family_id: refresh.familyId,
        expires_at: refresh.expiresAt,
        user_agent: userAgent,
        ip_address: ipAddress,
      },
    });

    await audit({
      actorUserId: user.id,
      action: 'AUTH_LOGIN_SUCCESS',
      targetType: 'User',
      targetId: user.id,
      details: { role: user.role, ipAddress },
    });

    return {
      user: serialiseUser(user),
      accessToken,
      refreshToken: refresh.token,
    };
  };

  /**
   * Rotates a valid refresh token and issues a fresh access + refresh pair.
   * If a previously rotated (revoked) refresh token is replayed, the entire
   * token family is revoked immediately to protect the account.
   */
  const refreshSession = async ({ rawRefreshToken, userAgent = null, ipAddress = null }) => {
    if (!rawRefreshToken) {
      throw ApiError.unauthorized('Refresh token is missing. Please sign in again.');
    }

    const payload = verifyRefreshToken(rawRefreshToken);
    const tokenHash = hashToken(rawRefreshToken);

    const storedToken = await db.refreshToken.findUnique({
      where: { token_hash: tokenHash },
      include: {
        user: {
          select: USER_PUBLIC_SELECT,
        },
      },
    });

    if (!storedToken) {
      throw ApiError.unauthorized('Your session is no longer valid. Please sign in again.');
    }

    // Reuse detection: a previously rotated or revoked token was submitted again.
    if (storedToken.revoked_at !== null) {
      await db.refreshToken.updateMany({
        where: {
          family_id: storedToken.family_id,
          revoked_at: null,
        },
        data: { revoked_at: new Date() },
      });

      await audit({
        actorUserId: storedToken.user_id,
        action: 'AUTH_REFRESH_REUSE_DETECTED',
        targetType: 'RefreshToken',
        targetId: storedToken.family_id,
        details: { ipAddress },
      });

      throw ApiError.unauthorized(
        'Session security check failed. Please sign in again on your device.',
      );
    }

    if (storedToken.expires_at.getTime() <= Date.now()) {
      await db.refreshToken.update({
        where: { id: storedToken.id },
        data: { revoked_at: new Date() },
      });
      throw ApiError.unauthorized('Your session has expired. Please sign in again.');
    }

    const user = storedToken.user;
    if (!user || user.id !== payload.sub) {
      throw ApiError.unauthorized('This account no longer exists. Please sign in again.');
    }

    if (user.status !== USER_STATUS.ACTIVE) {
      await db.refreshToken.updateMany({
        where: { user_id: user.id, revoked_at: null },
        data: { revoked_at: new Date() },
      });
      throw ApiError.forbidden('This account has been blocked. Contact an administrator.');
    }

    const nextRefresh = signRefreshToken({
      userId: user.id,
      familyId: storedToken.family_id,
    });
    const nextAccessToken = signAccessToken(user);

    await db.$transaction(async (tx) => {
      const replacement = await tx.refreshToken.create({
        data: {
          user_id: user.id,
          token_hash: hashToken(nextRefresh.token),
          family_id: storedToken.family_id,
          expires_at: nextRefresh.expiresAt,
          user_agent: userAgent,
          ip_address: ipAddress,
        },
      });

      await tx.refreshToken.update({
        where: { id: storedToken.id },
        data: {
          revoked_at: new Date(),
          replaced_by_id: replacement.id,
        },
      });
    });

    return {
      user: serialiseUser(user),
      accessToken: nextAccessToken,
      refreshToken: nextRefresh.token,
    };
  };

  const logout = async ({ rawRefreshToken = null, actorUserId = null, ipAddress = null }) => {
    let resolvedUserId = actorUserId;

    if (rawRefreshToken) {
      const tokenHash = hashToken(rawRefreshToken);
      const existing = await db.refreshToken.findUnique({
        where: { token_hash: tokenHash },
      });

      if (existing) {
        resolvedUserId = resolvedUserId ?? existing.user_id;
        await db.refreshToken.updateMany({
          where: { family_id: existing.family_id, revoked_at: null },
          data: { revoked_at: new Date() },
        });
      }
    }

    if (resolvedUserId) {
      await audit({
        actorUserId: resolvedUserId,
        action: 'AUTH_LOGOUT',
        targetType: 'User',
        targetId: resolvedUserId,
        details: { ipAddress },
      });
    }
  };

  /**
   * Allows any authenticated user to change ONLY their own password after
   * verifying their current password. Revokes existing refresh tokens so
   * stale sessions cannot continue using old credentials.
   */
  const changePassword = async ({ userId, currentPassword, newPassword, ipAddress = null }) => {
    const user = await db.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw ApiError.notFound('Account not found.');
    }

    const valid = await verifyPassword(currentPassword, user.password_hash);
    if (!valid) {
      throw ApiError.badRequest('Current password is incorrect.', {
        currentPassword: 'Current password is incorrect.',
      });
    }

    const nextHash = await hashPassword(newPassword);

    await db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { password_hash: nextHash },
      });

      await tx.refreshToken.updateMany({
        where: { user_id: userId, revoked_at: null },
        data: { revoked_at: new Date() },
      });

      await audit({
        tx,
        actorUserId: userId,
        action: 'AUTH_PASSWORD_CHANGED',
        targetType: 'User',
        targetId: userId,
        details: { selfService: true, ipAddress },
      });
    });

    return { message: 'Password updated successfully.' };
  };

  return {
    login,
    refreshSession,
    logout,
    changePassword,
  };
};

export const authService = createAuthService();
