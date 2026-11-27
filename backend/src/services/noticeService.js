import { prisma as defaultPrisma } from '../config/prisma.js';
import { emitToScope } from '../config/socket.js';
import { writeAuditLog } from './auditLogService.js';
import { ApiError } from '../utils/ApiError.js';
import { ROLES } from '../constants/roles.js';

export const createNoticeService = ({ db = defaultPrisma, audit = writeAuditLog } = {}) => {
  const resolveVisibleScopes = async (actor) => {
    const scopes = ['ALL', `USER:${actor.id}`];
    if (actor.role === ROLES.ADMIN) return null; // Admin sees all scopes

    if (actor.role === ROLES.STUDENT) {
      const st = await db.student.findUnique({ where: { user_id: actor.id } });
      if (st?.department) scopes.push(st.department.toUpperCase());
      if (st?.class_id) scopes.push(`CLASS:${st.class_id}`);
      return scopes;
    }

    if (actor.role === ROLES.FACULTY) {
      const fac = await db.faculty.findUnique({ where: { user_id: actor.id } });
      if (fac?.department) scopes.push(fac.department.toUpperCase());
      return scopes;
    }

    if (actor.role === ROLES.AUTHORITY) {
      if (!actor.department_scope || actor.department_scope === 'ALL') return null;
      scopes.push(actor.department_scope.toUpperCase());
      return scopes;
    }

    return scopes;
  };

  const list = async (query, actor) => {
    const allowedScopes = await resolveVisibleScopes(actor);
    const where = {};

    if (allowedScopes !== null) {
      where.OR = [
        { target_scope: { in: allowedScopes } },
        { posted_by: actor.id },
      ];
    }
    if (query.type) where.type = query.type;
    if (query.search) {
      where.AND = [
        {
          OR: [
            { title: { contains: query.search, mode: 'insensitive' } },
            { content: { contains: query.search, mode: 'insensitive' } },
          ],
        },
      ];
    }

    const notices = await db.notice.findMany({
      where,
      include: {
        poster: { select: { id: true, name: true, role: true } },
        reads: { where: { user_id: actor.id }, select: { read_at: true } },
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });

    const mapped = notices.map((n) => ({
      id: n.id,
      title: n.title,
      content: n.content,
      type: n.type,
      target_scope: n.target_scope,
      posted_by: n.posted_by,
      author: n.poster,
      created_at: n.created_at,
      is_read: n.reads.length > 0 || n.posted_by === actor.id,
      read_at: n.reads[0]?.read_at ?? null,
    }));

    const unreadCount = mapped.filter((n) => !n.is_read).length;
    const filtered = query.unreadOnly ? mapped.filter((n) => !n.is_read) : mapped;

    return { notices: filtered, unreadCount };
  };

  const create = async (payload, actor) => {
    let scope = payload.target_scope.trim();
    if (!scope.startsWith('USER:') && !scope.startsWith('CLASS:')) {
      scope = scope.toUpperCase();
    }

    if (
      actor.role === ROLES.AUTHORITY &&
      actor.department_scope &&
      actor.department_scope !== 'ALL' &&
      scope === 'ALL'
    ) {
      // Department HOD notices default to their department scope
      scope = actor.department_scope.toUpperCase();
    }

    if (actor.role === ROLES.FACULTY && scope === 'ALL') {
      const fac = await db.faculty.findUnique({ where: { user_id: actor.id } });
      if (fac?.department) scope = fac.department.toUpperCase();
    }

    const notice = await db.$transaction(async (tx) => {
      const created = await tx.notice.create({
        data: {
          title: payload.title,
          content: payload.content,
          type: payload.type,
          target_scope: scope,
          posted_by: actor.id,
        },
        include: {
          poster: { select: { id: true, name: true, role: true } },
        },
      });

      await audit({
        actorUserId: actor.id,
        action: "RESOURCE_CREATE",
        targetType: 'Notice',
        targetId: created.id,
        details: { title: created.title, type: created.type, target_scope: created.target_scope },
        tx,
      });

      return created;
    });

    emitToScope(notice.target_scope, 'notice:new', {
      id: notice.id,
      title: notice.title,
      content: notice.content,
      type: notice.type,
      target_scope: notice.target_scope,
      author: notice.poster,
      created_at: notice.created_at,
    });

    return { ...notice, author: notice.poster, is_read: true, read_at: new Date() };
  };

  const markRead = async (id, actor) => {
    const existing = await db.notice.findUnique({ where: { id } });
    if (!existing) throw ApiError.notFound('Notice not found.');

    await db.noticeRead.upsert({
      where: { notice_id_user_id: { notice_id: id, user_id: actor.id } },
      update: { read_at: new Date() },
      create: { notice_id: id, user_id: actor.id },
    });

    return { id, is_read: true };
  };

  const markAllRead = async (actor) => {
    const { notices } = await list({}, actor);
    const unreadIds = notices.filter((n) => !n.is_read).map((n) => n.id);
    if (unreadIds.length > 0) {
      await db.noticeRead.createMany({
        data: unreadIds.map((notice_id) => ({ notice_id, user_id: actor.id })),
        skipDuplicates: true,
      });
    }
    return { markedCount: unreadIds.length };
  };

  const remove = async (id, actor) => {
    const existing = await db.notice.findUnique({ where: { id } });
    if (!existing) throw ApiError.notFound('Notice not found.');
    if (actor.role !== ROLES.ADMIN && existing.posted_by !== actor.id) {
      throw ApiError.forbidden('Only the author or an administrator may delete this notice.');
    }

    await db.$transaction(async (tx) => {
      await tx.notice.delete({ where: { id } });
      await audit({
        actorUserId: actor.id,
        action: "RESOURCE_DELETE",
        targetType: 'Notice',
        targetId: id,
        details: { title: existing.title },
        tx,
      });
    });

    return { id };
  };

  return { list, create, markRead, markAllRead, remove };
};

export const noticeService = createNoticeService();
