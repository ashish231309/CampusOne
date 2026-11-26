import { prisma } from '../config/prisma.js';
import { logger } from '../utils/logger.js';

/**
 * Writes an immutable row to `audit_logs`.
 *
 * Accepts an optional Prisma transaction client (`tx`) so sensitive writes
 * (disciplinary actions, fines, overrides, admin mutations) record the audit
 * entry atomically alongside the underlying state change.
 */
export const writeAuditLog = async ({
  actorUserId = null,
  action,
  targetType,
  targetId = null,
  details = null,
  tx = null,
}) => {
  if (!action || !targetType) {
    throw new Error('writeAuditLog requires both `action` and `targetType`.');
  }

  const client = tx ?? prisma;

  return client.auditLog.create({
    data: {
      actor_user_id: actorUserId,
      action,
      target_type: targetType,
      target_id: targetId ? String(targetId) : null,
      details_json: details ?? undefined,
    },
  });
};

/**
 * Best-effort variant for non-transactional operational events (e.g. failed
 * sign-in attempts) so a logging fault does not mask the primary auth response.
 */
export const safeWriteAuditLog = async (payload) => {
  try {
    return await writeAuditLog(payload);
  } catch (error) {
    logger.warn('audit', `Failed to record audit event "${payload?.action}"`, error?.message);
    return null;
  }
};
