import { ApiError } from '../utils/ApiError.js';

const formatIssues = (issues = []) => {
  const details = {};
  for (const issue of issues) {
    const key = issue.path?.length ? issue.path.join('.') : '_root';
    if (!details[key]) {
      details[key] = issue.message;
    }
  }
  return details;
};

/**
 * Zod-based request validation middleware.
 * Validates any combination of `body`, `query` and `params` and stores parsed
 * results on `req.validated`. Rejects invalid payloads with a 422 envelope
 * carrying field-level messages.
 */
export const validate = (schemas = {}) => (req, _res, next) => {
  const details = {};
  const validated = {};

  for (const segment of ['params', 'query', 'body']) {
    const schema = schemas[segment];
    if (!schema) continue;

    const result = schema.safeParse(req[segment] ?? {});
    if (!result.success) {
      const segmentErrors = formatIssues(result.error.issues);
      for (const [field, message] of Object.entries(segmentErrors)) {
        const key = segment === 'body' ? field : `${segment}.${field}`;
        if (!details[key]) {
          details[key] = message;
        }
      }
      continue;
    }

    validated[segment] = result.data;
    if (segment === 'body') {
      req.body = result.data;
    }
  }

  if (Object.keys(details).length > 0) {
    return next(ApiError.unprocessable('The submitted data failed validation.', details));
  }

  req.validated = {
    ...(req.validated ?? {}),
    ...validated,
  };

  return next();
};
