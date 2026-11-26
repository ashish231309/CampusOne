import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';

import { env } from './config/env.js';
import defaultRoutes from './routes/index.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';

/**
 * Builds the Express application without binding a port so it stays directly
 * importable from verification scripts and automated tests.
 */
export const createApp = ({ routes = defaultRoutes } = {}) => {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        // Non-browser clients (mobile native apps, curl, local bridge services)
        // omit the Origin header and authenticate via tokens or device keys.
        if (!origin) return callback(null, true);
        if (env.security.allowedOrigins.includes(origin)) return callback(null, true);
        if (!env.isProduction && /\.e2b\.app$/i.test(new URL(origin).hostname)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    }),
  );

  app.use(compression());
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  if (!env.isTest) {
    app.use(
      morgan(env.isProduction ? 'combined' : 'dev', {
        skip: (req) => req.path === `${env.apiPrefix}/health`,
      }),
    );
  }

  app.use(
    env.apiPrefix,
    rateLimit({
      windowMs: env.security.rateLimit.windowMs,
      max: env.security.rateLimit.max,
      standardHeaders: true,
      legacyHeaders: false,
      skip: () => env.isTest,
      message: {
        success: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests. Please slow down and try again shortly.',
        },
      },
    }),
  );

  app.use(env.apiPrefix, routes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
};
