import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

dotenv.config({ path: path.join(backendRoot, '.env'), quiet: true });

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';
const isTest = nodeEnv === 'test';

const DEV_ACCESS_SECRET = 'campusone-dev-access-secret-do-not-use-in-prod';
const DEV_REFRESH_SECRET = 'campusone-dev-refresh-secret-do-not-use-in-prod';

const readString = (key, fallback = '') => {
  const value = process.env[key];
  return value && value.trim() !== '' ? value.trim() : fallback;
};

const readNumber = (key, fallback) => {
  const value = Number(process.env[key]);
  return Number.isFinite(value) ? value : fallback;
};

const parseDurationMs = (expression, fallbackMs) => {
  const match = String(expression ?? '')
    .trim()
    .match(/^(\d+)(ms|s|m|h|d)$/i);
  if (!match) return fallbackMs;

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = {
    ms: 1,
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return amount * (multipliers[unit] ?? 1);
};

const allowedOrigins = readString('CLIENT_ORIGIN', 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const accessSecret = readString('JWT_ACCESS_SECRET', DEV_ACCESS_SECRET);
const refreshSecret = readString('JWT_REFRESH_SECRET', DEV_REFRESH_SECRET);

if (isProduction) {
  if (accessSecret === DEV_ACCESS_SECRET) {
    throw new Error('JWT_ACCESS_SECRET must be set to a strong, unique value in production.');
  }
  if (refreshSecret === DEV_REFRESH_SECRET) {
    throw new Error('JWT_REFRESH_SECRET must be set to a strong, unique value in production.');
  }
  if (accessSecret === refreshSecret) {
    throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be distinct values.');
  }
}

const accessExpiresIn = readString('JWT_ACCESS_EXPIRES_IN', '15m');
const refreshExpiresIn = readString('JWT_REFRESH_EXPIRES_IN', '7d');

export const env = Object.freeze({
  nodeEnv,
  isProduction,
  isTest,
  isDevelopment: nodeEnv === 'development',
  host: readString('HOST', '0.0.0.0'),
  port: readNumber('PORT', 5000),
  apiPrefix: readString('API_PREFIX', '/api'),
  backendRoot,

  database: {
    url: readString(
      'DATABASE_URL',
      'postgresql://postgres:postgres@localhost:5432/campusone?schema=public',
    ),
  },

  jwt: {
    accessSecret,
    refreshSecret,
    accessExpiresIn,
    refreshExpiresIn,
    accessExpiresMs: parseDurationMs(accessExpiresIn, 15 * 60 * 1000),
    refreshExpiresMs: parseDurationMs(refreshExpiresIn, 7 * 24 * 60 * 60 * 1000),
  },

  cookie: {
    refreshName: readString('REFRESH_COOKIE_NAME', 'campusone_refresh_token'),
    sameSite: readString('COOKIE_SAME_SITE', 'lax'),
    domain: readString('COOKIE_DOMAIN', '') || undefined,
    secure: isProduction,
  },

  security: {
    bcryptSaltRounds: readNumber('BCRYPT_SALT_ROUNDS', 10),
    allowedOrigins,
    rateLimit: {
      windowMs: readNumber('RATE_LIMIT_WINDOW_MS', 15 * 60 * 1000),
      max: readNumber('RATE_LIMIT_MAX', 500),
    },
    authRateLimit: {
      windowMs: readNumber('AUTH_RATE_LIMIT_WINDOW_MS', 15 * 60 * 1000),
      max: readNumber('AUTH_RATE_LIMIT_MAX', 30),
    },
  },

  logLevel: readString('LOG_LEVEL', isProduction ? 'info' : 'debug'),
});
