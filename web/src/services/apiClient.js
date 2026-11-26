import { appConfig } from '../config/app.js';

/**
 * Normalised API failure so components can inspect `error.details` or
 * `error.code` consistently across network errors and HTTP responses.
 */
export class ApiRequestError extends Error {
  constructor(message, { status = 0, code = 'UNKNOWN', details = null } = {}) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  get isNetworkError() {
    return this.code === 'NETWORK_ERROR';
  }

  get isUnauthorized() {
    return this.status === 401;
  }

  get isForbidden() {
    return this.status === 403;
  }

  get isNotFound() {
    return this.status === 404;
  }

  get isValidationError() {
    return this.status === 422;
  }

  get isCancelled() {
    return this.code === 'CANCELLED';
  }
}

/**
 * Access tokens on the web stay strictly in memory — never in localStorage —
 * while refresh tokens live inside httpOnly cookies managed by the backend.
 */
let memoryAccessToken = null;

export const authToken = {
  get: () => memoryAccessToken,
  set: (token) => {
    memoryAccessToken = token ?? null;
  },
  clear: () => {
    memoryAccessToken = null;
  },
};

const CREDENTIAL_ENDPOINTS = ['/auth/login', '/auth/refresh'];
const unauthorizedListeners = new Set();

export const onUnauthorized = (listener) => {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
};

const notifyUnauthorized = () => {
  authToken.clear();
  unauthorizedListeners.forEach((listener) => listener());
};

const buildUrl = (path) => `${appConfig.apiBaseUrl}${path.startsWith('/') ? path : `/${path}`}`;

const parseBody = async (response) => {
  if (response.status === 204) return null;
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

const request = async (path, { method = 'GET', body, query, signal, timeout } = {}) => {
  const url = new URL(buildUrl(path), window.location.origin);

  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') return;
      url.searchParams.set(key, value);
    });
  }

  const controller = new AbortController();
  if (signal?.aborted) {
    throw new ApiRequestError('The request was superseded before it was sent.', {
      code: 'CANCELLED',
    });
  }

  const abortTimer = setTimeout(() => controller.abort(), timeout ?? appConfig.apiTimeoutMs);
  const abortFromCaller = () => controller.abort();
  signal?.addEventListener('abort', abortFromCaller);

  const token = authToken.get();
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const response = await fetch(url, {
      method,
      headers,
      credentials: 'include',
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });

    const payload = await parseBody(response);

    if (!response.ok) {
      if (response.status === 401 && token && !CREDENTIAL_ENDPOINTS.includes(path)) {
        notifyUnauthorized();
      }

      throw new ApiRequestError(
        payload?.error?.message ?? `The request failed with status ${response.status}.`,
        {
          status: response.status,
          code: payload?.error?.code ?? 'REQUEST_FAILED',
          details: payload?.error?.details ?? null,
        },
      );
    }

    return { data: payload?.data ?? null, meta: payload?.meta ?? null };
  } catch (error) {
    if (error instanceof ApiRequestError) throw error;

    if (error?.name === 'AbortError') {
      if (signal?.aborted) {
        throw new ApiRequestError('The request was superseded by a newer one.', {
          code: 'CANCELLED',
        });
      }

      throw new ApiRequestError('The request took too long and was cancelled.', {
        code: 'TIMEOUT',
      });
    }

    throw new ApiRequestError(
      'CampusOne could not reach the API. Make sure the backend server is running and try again.',
      { code: 'NETWORK_ERROR' },
    );
  } finally {
    clearTimeout(abortTimer);
    signal?.removeEventListener('abort', abortFromCaller);
  }
};

export const apiRequest = {
  get: (path, options) => request(path, { ...options, method: 'GET' }),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }),
  put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
  delete: (path, options) => request(path, { ...options, method: 'DELETE' }),
};

const unwrap = (call) => async (path, bodyOrOptions, maybeOptions) => {
  const result = await call(path, bodyOrOptions, maybeOptions);
  return result.data;
};

export const api = {
  get: unwrap(apiRequest.get),
  post: unwrap(apiRequest.post),
  patch: unwrap(apiRequest.patch),
  put: unwrap(apiRequest.put),
  delete: unwrap(apiRequest.delete),
};

export const toErrorMessage = (error) =>
  error instanceof ApiRequestError
    ? error.message
    : 'Something unexpected went wrong. Please try again.';
