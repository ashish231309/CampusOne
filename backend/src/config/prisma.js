import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { env } from './env.js';

const globalForPrisma = globalThis;

const createPrismaClient = () => {
  const poolMax = Number(process.env.PG_POOL_MAX);
  const adapter = new PrismaPg({
    connectionString: env.database.url,
    ...(Number.isFinite(poolMax) && poolMax > 0 ? { max: poolMax } : {}),
  });
  return new PrismaClient({
    adapter,
    log: env.isDevelopment ? ['warn', 'error'] : ['error'],
  });
};

/**
 * Shared Prisma client instance backed by the official PostgreSQL driver
 * adapter. Reused across hot reloads in development so connection pools are
 * not exhausted.
 */
export const prisma = globalForPrisma.__campusonePrisma ?? createPrismaClient();

if (!env.isProduction) {
  globalForPrisma.__campusonePrisma = prisma;
}

/**
 * Checks whether PostgreSQL is reachable without crashing callers when the
 * database is temporarily offline.
 */
export const checkDatabaseHealth = async () => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return { status: 'connected' };
  } catch (error) {
    return {
      status: 'disconnected',
      message: error?.message ?? 'Unable to reach PostgreSQL.',
    };
  }
};

export const disconnectDatabase = async () => {
  await prisma.$disconnect();
};
