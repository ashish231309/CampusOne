import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ApiError } from './ApiError.js';

/**
 * Issues a short-lived JWT access token carrying user identity, role and
 * department scope. The server still verifies account status against the
 * database on protected requests.
 */
export const signAccessToken = (user) =>
  jwt.sign(
    {
      sub: user.id,
      role: user.role,
      department_scope: user.department_scope ?? null,
      type: 'access',
    },
    env.jwt.accessSecret,
    { expiresIn: env.jwt.accessExpiresIn },
  );

/**
 * Issues a longer-lived refresh token bound to a token family so rotation and
 * replay detection can revoke compromised sessions cleanly.
 */
export const signRefreshToken = ({ userId, familyId = crypto.randomUUID() }) => {
  const jti = crypto.randomUUID();
  const token = jwt.sign(
    {
      sub: userId,
      jti,
      familyId,
      type: 'refresh',
    },
    env.jwt.refreshSecret,
    { expiresIn: env.jwt.refreshExpiresIn },
  );

  const expiresAt = new Date(Date.now() + env.jwt.refreshExpiresMs);

  return { token, jti, familyId, expiresAt };
};

export const verifyAccessToken = (token) => {
  const payload = jwt.verify(token, env.jwt.accessSecret);
  if (payload?.type !== 'access' || !payload?.sub) {
    throw ApiError.unauthorized('Invalid access token.');
  }
  return payload;
};

export const verifyRefreshToken = (token) => {
  const payload = jwt.verify(token, env.jwt.refreshSecret);
  if (payload?.type !== 'refresh' || !payload?.sub || !payload?.familyId) {
    throw ApiError.unauthorized('Invalid refresh token.');
  }
  return payload;
};

/**
 * One-way SHA-256 digest used when storing refresh tokens in PostgreSQL so
 * database reads never expose raw bearer credentials.
 */
export const hashToken = (rawToken) =>
  crypto.createHash('sha256').update(String(rawToken)).digest('hex');
