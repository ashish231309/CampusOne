import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';

const formatZodIssues = (issues = []) => {
  const details = {};
  for (const issue of issues) {
    const key = issue.path?.length ? issue.path.join('.') : '_root';
    if (!details[key]) {
      details[key] = issue.message;
    }
  }
  return details;
};

const isPrismaKnownError = (error) =>
  error?.name === 'PrismaClientKnownRequestError' && typeof error?.code === 'string';

const isPrismaConnectionError = (error) => {
  if (error?.name === 'PrismaClientInitializationError') return true;
  if (isPrismaKnownError(error) && ['P1001', 'P1002', 'P1008', 'P1017'].includes(error.code)) {
    return true;
  }
  return /can't reach database server|connection refused|timed out fetching a new connection/i.test(
    error?.message ?? '',
  );
};

const normalise = (error) => {
  if (error instanceof ApiError) return error;

  if (error instanceof ZodError || error?.name === 'ZodError') {
    return ApiError.unprocessable(
      'The submitted data failed validation.',
      formatZodIssues(error.issues),
    );
  }

  if (isPrismaConnectionError(error)) {
    return ApiError.serviceUnavailable();
  }

  if (isPrismaKnownError(error)) {
    if (error.code === 'P2002') {
      const target = Array.isArray(error.meta?.target)
        ? error.meta.target.join(', ')
        : String(error.meta?.target ?? 'value');
      const details = Array.isArray(error.meta?.target)
        ? Object.fromEntries(
            error.meta.target.map((field) => [field, `This ${field} is already in use.`]),
          )
        : undefined;
      return ApiError.conflict(`A record with that ${target} already exists.`, details);
    }

    if (error.code === 'P2025') {
      return ApiError.notFound('The requested record could not be found.');
    }

    if (error.code === 'P2003') {
      return ApiError.badRequest('A referenced record does not exist or cannot be modified.');
    }
  }

  if (error?.name === 'PrismaClientValidationError') {
    return ApiError.badRequest('Invalid query parameters or payload structure.');
  }

  if (error?.name === 'JsonWebTokenError' || error?.name === 'TokenExpiredError') {
    return ApiError.unauthorized('Your session is invalid or has expired. Please sign in again.');
  }

  if (error instanceof SyntaxError && 'body' in error) {
    return ApiError.badRequest('The request body is not valid JSON.');
  }

  return new ApiError(500, 'Something went wrong on our end. Please try again.');
};

/**
 * Terminal error handler. Express 5 automatically forwards rejected promises
 * from async route handlers here.
 */
export const errorHandler = (error, req, res, _next) => {
  const apiError = normalise(error);

  if (apiError.code === 'DATABASE_UNAVAILABLE') {
    logger.warn('api', `${req.method} ${req.originalUrl} -> 503 (database unavailable)`);
  } else if (apiError.statusCode >= 500) {
    logger.error('api', `${req.method} ${req.originalUrl} -> ${apiError.statusCode}`, error?.stack);
  }

  const body = {
    success: false,
    error: {
      code: apiError.code ?? 'INTERNAL_ERROR',
      message: apiError.message,
    },
  };

  if (apiError.details) {
    body.error.details = apiError.details;
  }

  if (!env.isProduction && apiError.statusCode >= 500 && apiError.statusCode !== 503) {
    body.error.stack = error?.stack;
  }

  return res.status(apiError.statusCode).json(body);
};
