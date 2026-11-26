import { checkDatabaseHealth } from '../config/prisma.js';
import { sendSuccess } from '../utils/response.js';

export const getHealth = async (_req, res) => {
  const database = await checkDatabaseHealth();
  const isHealthy = database.status === 'connected';

  return sendSuccess(
    res,
    {
      service: 'campusone-backend',
      status: isHealthy ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      database: database.status,
    },
    { statusCode: isHealthy ? 200 : 503 },
  );
};
