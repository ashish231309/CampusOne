import crypto from 'node:crypto';
import { prisma as defaultPrisma } from '../config/prisma.js';
import { writeAuditLog } from './auditLogService.js';
import { ApiError } from '../utils/ApiError.js';

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

export const createDeviceService = ({ db = defaultPrisma, audit = writeAuditLog } = {}) => {
  const list = async () => {
    const devices = await db.device.findMany({
      include: { _count: { select: { attendance_records: true } } },
      orderBy: { device_code: 'asc' },
    });
    return devices.map(({ api_key_hash: _ignored, ...rest }) => ({
      ...rest,
      has_api_key: Boolean(_ignored),
    }));
  };

  const create = async (payload, actor) => {
    const rawKey = payload.api_key || `co_dev_${crypto.randomBytes(18).toString('hex')}`;
    const keyHash = sha256(rawKey);

    const device = await db.$transaction(async (tx) => {
      const created = await tx.device.create({
        data: {
          device_code: payload.device_code.toUpperCase(),
          type: payload.type,
          mapped_room: payload.mapped_room,
          api_key_hash: keyHash,
          is_active: payload.is_active ?? true,
        },
        include: { _count: { select: { attendance_records: true } } },
      });

      await audit({
        actorUserId: actor.id,
        action: 'RESOURCE_CREATE',
        targetType: 'Device',
        targetId: created.id,
        details: { device_code: created.device_code, type: created.type, mapped_room: created.mapped_room },
        tx,
      });

      return created;
    });

    const { api_key_hash: _ignored, ...safeDevice } = device;
    return { device: { ...safeDevice, has_api_key: Boolean(_ignored) }, api_key: rawKey };
  };

  const update = async (id, payload, actor) => {
    const existing = await db.device.findUnique({ where: { id } });
    if (!existing) throw ApiError.notFound('Biometric device not found.');

    let rotatedKey = null;
    const data = {};
    if (payload.type) data.type = payload.type;
    if (payload.mapped_room) data.mapped_room = payload.mapped_room;
    if (typeof payload.is_active === 'boolean') data.is_active = payload.is_active;
    if (payload.rotate_api_key) {
      rotatedKey = `co_dev_${crypto.randomBytes(18).toString('hex')}`;
      data.api_key_hash = sha256(rotatedKey);
    }

    const updated = await db.$transaction(async (tx) => {
      const dev = await tx.device.update({
        where: { id },
        data,
        include: { _count: { select: { attendance_records: true } } },
      });

      await audit({
        actorUserId: actor.id,
        action: 'RESOURCE_UPDATE',
        targetType: 'Device',
        targetId: dev.id,
        details: { ...payload, rotated_key: Boolean(rotatedKey) },
        tx,
      });

      return dev;
    });

    const { api_key_hash: _ignored, ...safeDevice } = updated;
    return {
      device: { ...safeDevice, has_api_key: Boolean(_ignored) },
      ...(rotatedKey ? { api_key: rotatedKey } : {}),
    };
  };

  const remove = async (id, actor) => {
    const existing = await db.device.findUnique({ where: { id } });
    if (!existing) throw ApiError.notFound('Biometric device not found.');

    await db.$transaction(async (tx) => {
      await tx.device.delete({ where: { id } });
      await audit({
        actorUserId: actor.id,
        action: 'RESOURCE_DELETE',
        targetType: 'Device',
        targetId: id,
        details: { device_code: existing.device_code },
        tx,
      });
    });

    return { id };
  };

  return { list, create, update, remove };
};

export const deviceService = createDeviceService();
