import { Server } from 'socket.io';
import { env } from './env.js';
import { prisma } from './prisma.js';
import { verifyAccessToken } from '../utils/token.js';
import { logger } from '../utils/logger.js';

let ioInstance = null;

const isAllowedOrigin = (origin) => {
  if (!origin) return true;
  if (env.security.allowedOrigins.includes(origin)) return true;
  try {
    if (!env.isProduction && /\.e2b\.app$/i.test(new URL(origin).hostname)) return true;
  } catch {
    return false;
  }
  return false;
};

export const initSocketServer = (httpServer) => {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => callback(null, isAllowedOrigin(origin)),
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  ioInstance.use(async (socket, next) => {
    try {
      const rawToken =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization?.startsWith('Bearer ')
          ? socket.handshake.headers.authorization.slice(7).trim()
          : '');

      if (!rawToken) {
        return next(new Error('Authentication required for real-time connection.'));
      }

      const payload = verifyAccessToken(rawToken);
      const user = await prisma.user.findUnique({
        where: { id: payload.sub },
        select: {
          id: true,
          name: true,
          role: true,
          department_scope: true,
          status: true,
          student_profile: { select: { id: true, department: true, section: true, class_id: true } },
          faculty_profile: { select: { id: true, department: true } },
        },
      });

      if (!user || user.status !== 'active') {
        return next(new Error('Invalid or inactive session.'));
      }

      socket.user = user;
      return next();
    } catch {
      return next(new Error('Invalid or expired access token.'));
    }
  });

  ioInstance.on('connection', (socket) => {
    const user = socket.user;
    socket.join('ALL');
    socket.join(`user:${user.id}`);
    socket.join(`role:${user.role}`);

    if (user.student_profile?.department) {
      socket.join(`dept:${user.student_profile.department.toUpperCase()}`);
      if (user.student_profile.class_id) socket.join(`class:${user.student_profile.class_id}`);
    }
    if (user.faculty_profile?.department) {
      socket.join(`dept:${user.faculty_profile.department.toUpperCase()}`);
    }
    if (user.department_scope && user.department_scope !== 'ALL') {
      socket.join(`dept:${user.department_scope.toUpperCase()}`);
    }

    logger.debug?.('socket', `Connected ${user.role} ${user.id} (${socket.id})`);

    socket.on('disconnect', () => {
      logger.debug?.('socket', `Disconnected ${user.id} (${socket.id})`);
    });
  });

  return ioInstance;
};

export const getSocketServer = () => ioInstance;

export const emitToUser = (userId, event, payload) => {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${userId}`).emit(event, payload);
};

export const emitToRoom = (room, event, payload) => {
  if (!ioInstance || !room) return;
  ioInstance.to(room).emit(event, payload);
};

export const emitToScope = (targetScope, event, payload) => {
  if (!ioInstance) return;
  const scope = String(targetScope || 'ALL').trim();
  if (!scope || scope.toUpperCase() === 'ALL') {
    ioInstance.to('ALL').emit(event, payload);
    return;
  }
  if (scope.startsWith('USER:')) {
    ioInstance.to(`user:${scope.slice(5)}`).emit(event, payload);
    return;
  }
  if (scope.startsWith('CLASS:')) {
    ioInstance.to(`class:${scope.slice(6)}`).emit(event, payload);
    return;
  }
  ioInstance.to(`dept:${scope.toUpperCase()}`).emit(event, payload);
  ioInstance.to('role:admin').emit(event, payload);
};
