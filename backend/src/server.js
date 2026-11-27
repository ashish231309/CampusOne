import http from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { checkDatabaseHealth, disconnectDatabase } from './config/prisma.js';
import { initSocketServer } from './config/socket.js';
import { logger } from './utils/logger.js';

const app = createApp();
const server = http.createServer(app);
initSocketServer(server);

server.listen(env.port, env.host, async () => {
  logger.info(
    'server',
    `CampusOne API + Socket.io listening on http://${env.host}:${env.port}${env.apiPrefix} (${env.nodeEnv})`,
  );

  const db = await checkDatabaseHealth();
  if (db.status === 'connected') {
    logger.info('db', 'PostgreSQL connection verified.');
  } else {
    logger.warn(
      'db',
      'PostgreSQL is not reachable yet. Start PostgreSQL and configure DATABASE_URL in backend/.env.',
    );
  }
});

let shuttingDown = false;

const shutdown = async (signal) => {
  if (shuttingDown) return;
  shuttingDown = true;

  logger.info('server', `Received ${signal}. Shutting down gracefully...`);
  server.close(async () => {
    await disconnectDatabase().catch(() => {});
    process.exit(0);
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
