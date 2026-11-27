import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma as defaultPrisma } from '../config/prisma.js';
import { emitToRoom, emitToUser } from '../config/socket.js';
import { writeAuditLog } from './auditLogService.js';
import { ApiError } from '../utils/ApiError.js';

const EARTH_RADIUS_M = 6371000;
export const QR_TTL_SECONDS = 45;

/**
 * Pure Haversine distance calculator (in meters) between two WGS-84 coordinates.
 * Directly unit-tested in Jest.
 */
export const haversineDistanceMeters = (lat1, lng1, lat2, lng2) => {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_M * c;
};

export const createEventService = ({ db = defaultPrisma, audit = writeAuditLog } = {}) => {
  const list = async () => {
    return db.event.findMany({
      include: {
        creator: { select: { id: true, name: true, role: true } },
        _count: { select: { attendance_records: true } },
      },
      orderBy: { start_time: 'desc' },
    });
  };

  const getById = async (id) => {
    const event = await db.event.findUnique({
      where: { id },
      include: {
        creator: { select: { id: true, name: true, role: true } },
        _count: { select: { attendance_records: true } },
      },
    });
    if (!event) throw ApiError.notFound('Event not found.');
    return event;
  };

  const create = async (payload, actor) => {
    const start = new Date(payload.start_time);
    const end = new Date(payload.end_time);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      throw ApiError.badRequest('Event end_time must be after start_time.');
    }

    return db.$transaction(async (tx) => {
      const created = await tx.event.create({
        data: {
          title: payload.title,
          venue: payload.venue,
          start_time: start,
          end_time: end,
          geofence_lat: payload.geofence_lat,
          geofence_lng: payload.geofence_lng,
          geofence_radius_m: payload.geofence_radius_m,
          created_by: actor.id,
        },
        include: {
          creator: { select: { id: true, name: true, role: true } },
          _count: { select: { attendance_records: true } },
        },
      });

      await audit({
        actorUserId: actor.id,
        action: 'RESOURCE_CREATE',
        targetType: 'Event',
        targetId: created.id,
        details: { title: created.title, venue: created.venue, radius_m: created.geofence_radius_m },
        tx,
      });

      return created;
    });
  };

  const remove = async (id, actor) => {
    const existing = await db.event.findUnique({ where: { id } });
    if (!existing) throw ApiError.notFound('Event not found.');

    await db.$transaction(async (tx) => {
      await tx.event.delete({ where: { id } });
      await audit({
        actorUserId: actor.id,
        action: 'RESOURCE_DELETE',
        targetType: 'Event',
        targetId: id,
        details: { title: existing.title },
        tx,
      });
    });

    return { id };
  };

  const issueQrToken = async (eventId, actor) => {
    const event = await getById(eventId);
    const nonce = crypto.randomBytes(16).toString('hex');
    const expiresAt = new Date(Date.now() + QR_TTL_SECONDS * 1000);

    await db.qrTokenNonce.create({
      data: {
        event_id: event.id,
        nonce,
        issued_by: actor.id,
        expires_at: expiresAt,
      },
    });

    const token = jwt.sign(
      {
        type: 'event_qr',
        event_id: event.id,
        nonce,
      },
      env.jwt.accessSecret,
      { expiresIn: `${QR_TTL_SECONDS}s` },
    );

    return {
      token,
      nonce,
      event_id: event.id,
      ttl_seconds: QR_TTL_SECONDS,
      expires_at: expiresAt.toISOString(),
      event: {
        id: event.id,
        title: event.title,
        venue: event.venue,
        geofence_lat: event.geofence_lat,
        geofence_lng: event.geofence_lng,
        geofence_radius_m: event.geofence_radius_m,
        attendee_count: event._count.attendance_records,
      },
    };
  };

  const scanQr = async (eventId, payload, actor) => {
    const event = await db.event.findUnique({ where: { id: eventId } });
    if (!event) throw ApiError.notFound('Event not found.');

    const student = await db.student.findUnique({ where: { user_id: actor.id } });
    if (!student) throw ApiError.forbidden('Only enrolled students can scan event attendance QR codes.');

    let decoded;
    try {
      decoded = jwt.verify(payload.qr_token, env.jwt.accessSecret);
    } catch {
      throw ApiError.badRequest('QR code has expired or is invalid. Scan the freshly rotated code on screen.');
    }

    if (decoded?.type !== 'event_qr' || decoded?.event_id !== event.id || !decoded?.nonce) {
      throw ApiError.badRequest('QR token does not match this campus event.');
    }

    const nonceRecord = await db.qrTokenNonce.findUnique({ where: { nonce: decoded.nonce } });
    if (!nonceRecord || nonceRecord.event_id !== event.id || nonceRecord.expires_at < new Date()) {
      throw ApiError.badRequest('QR code window expired (45-second freshness check failed).');
    }

    const distanceMeters = haversineDistanceMeters(
      payload.lat,
      payload.lng,
      event.geofence_lat,
      event.geofence_lng,
    );

    if (distanceMeters > event.geofence_radius_m) {
      throw ApiError.forbidden(
        `Outside event geofence: you are ${Math.round(distanceMeters)}m from ${event.venue} (allowed radius: ${event.geofence_radius_m}m).`,
        {
          distance_m: Math.round(distanceMeters),
          allowed_radius_m: event.geofence_radius_m,
        },
      );
    }

    const duplicate = await db.attendance.findFirst({
      where: { student_id: student.id, event_id: event.id },
    });
    if (duplicate) {
      throw ApiError.conflict('Your attendance for this event is already recorded.');
    }

    const record = await db.$transaction(async (tx) => {
      const created = await tx.attendance.create({
        data: {
          student_id: student.id,
          event_id: event.id,
          source: 'qr_event',
          status: 'present',
        },
        include: {
          student: { select: { id: true, roll_no: true, name: true, department: true, section: true } },
        },
      });

      await audit({
        actorUserId: actor.id,
        action: 'RESOURCE_CREATE',
        targetType: 'EventAttendance',
        targetId: created.id,
        details: {
          event_id: event.id,
          event_title: event.title,
          distance_m: Math.round(distanceMeters),
          nonce: decoded.nonce,
        },
        tx,
      });

      return created;
    });

    const checkinEvent = {
      id: record.id,
      event_id: event.id,
      event_title: event.title,
      student_id: student.id,
      roll_no: student.roll_no,
      student_name: student.name,
      distance_m: Math.round(distanceMeters),
      timestamp: record.timestamp,
    };

    emitToUser(actor.id, 'attendance:marked', {
      ...checkinEvent,
      course_code: event.title,
      status: 'present',
      source: 'qr',
    });
    emitToRoom('role:admin', 'event:checkin', checkinEvent);
    emitToRoom('role:authority', 'event:checkin', checkinEvent);

    return {
      record,
      distance_m: Math.round(distanceMeters),
      allowed_radius_m: event.geofence_radius_m,
    };
  };

  const listAttendees = async (eventId) => {
    const event = await getById(eventId);
    const records = await db.attendance.findMany({
      where: { event_id: event.id },
      include: {
        student: { select: { id: true, roll_no: true, name: true, department: true, course: true, section: true } },
      },
      orderBy: { timestamp: 'desc' },
    });
    return { event, attendees: records };
  };

  return { list, getById, create, remove, issueQrToken, scanQr, listAttendees };
};

export const eventService = createEventService();
