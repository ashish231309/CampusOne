import axios from 'axios';
import { appConfig } from '../config/app.js';

/**
 * Normalised API failure so components can inspect `error.details`,
 * `error.status`, or `error.code` consistently across Axios responses and
 * network errors.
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

  get isConflict() {
    return this.status === 409;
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

const AUTH_SKIP_REFRESH_PATHS = ['/auth/login', '/auth/refresh', '/auth/logout'];

const unauthorizedListeners = new Set();
const tokenRefreshListeners = new Set();

export const onUnauthorized = (listener) => {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
};

export const onTokenRefreshed = (listener) => {
  tokenRefreshListeners.add(listener);
  return () => tokenRefreshListeners.delete(listener);
};

const notifyUnauthorized = () => {
  authToken.clear();
  unauthorizedListeners.forEach((listener) => listener());
};

const notifyTokenRefreshed = (sessionData) => {
  tokenRefreshListeners.forEach((listener) => listener(sessionData));
};

const shouldSkipRefresh = (url = '') =>
  AUTH_SKIP_REFRESH_PATHS.some((path) => String(url).includes(path));

const normaliseAxiosError = (error) => {
  if (error instanceof ApiRequestError) return error;

  if (axios.isCancel(error) || error?.code === 'ERR_CANCELED') {
    return new ApiRequestError('The request was superseded before it completed.', {
      code: 'CANCELLED',
    });
  }

  if (error?.code === 'ECONNABORTED') {
    return new ApiRequestError('The request took too long and was cancelled.', {
      code: 'TIMEOUT',
    });
  }

  if (error?.response) {
    const { status, data } = error.response;
    return new ApiRequestError(
      data?.error?.message ?? `The request failed with status ${status}.`,
      {
        status,
        code: data?.error?.code ?? 'REQUEST_FAILED',
        details: data?.error?.details ?? null,
      },
    );
  }

  return new ApiRequestError(
    'CampusOne could not reach the API. Make sure the backend server is running and try again.',
    { code: 'NETWORK_ERROR' },
  );
};

/**
 * Shared Axios instance for the entire web app.
 * Sends credentials (httpOnly refresh cookie) and automatically attaches the
 * in-memory Bearer access token.
 */
export const httpClient = axios.create({
  baseURL: appConfig.apiBaseUrl,
  timeout: appConfig.apiTimeoutMs,
  withCredentials: true,
  headers: {
    Accept: 'application/json',
  },
});

httpClient.interceptors.request.use((config) => {
  const token = authToken.get();
  if (token && !config.headers?.Authorization) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/**
 * Single-flight refresh promise so concurrent 401 responses share one refresh
 * request instead of racing and triggering refresh token replay revocation.
 */
let activeRefreshPromise = null;

const refreshAccessToken = async () => {
  if (!activeRefreshPromise) {
    activeRefreshPromise = axios
      .post(
        `${appConfig.apiBaseUrl}/auth/refresh`,
        {},
        {
          withCredentials: true,
          timeout: appConfig.apiTimeoutMs,
          headers: { Accept: 'application/json' },
        },
      )
      .then((response) => {
        const sessionData = response.data?.data ?? null;
        if (!sessionData?.accessToken) {
          throw new Error('Refresh response did not include an access token.');
        }
        authToken.set(sessionData.accessToken);
        notifyTokenRefreshed(sessionData);
        return sessionData;
      })
      .finally(() => {
        activeRefreshPromise = null;
      });
  }

  return activeRefreshPromise;
};

httpClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error?.config;

    if (
      error?.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !shouldSkipRefresh(originalRequest.url)
    ) {
      originalRequest._retry = true;

      try {
        const refreshed = await refreshAccessToken();
        originalRequest.headers = originalRequest.headers ?? {};
        originalRequest.headers.Authorization = `Bearer ${refreshed.accessToken}`;
        return httpClient(originalRequest);
      } catch (refreshError) {
        notifyUnauthorized();
        return Promise.reject(normaliseAxiosError(refreshError));
      }
    }

    return Promise.reject(normaliseAxiosError(error));
  },
);

const cleanParams = (query) => {
  if (!query) return undefined;
  const entries = Object.entries(query).filter(
    ([, value]) => value !== undefined && value !== null && value !== '',
  );
  return entries.length ? Object.fromEntries(entries) : undefined;
};

const runRequest = async (method, path, { body, query, signal, timeout } = {}) => {
  const response = await httpClient.request({
    method,
    url: path.startsWith('/') ? path : `/${path}`,
    data: body,
    params: cleanParams(query),
    signal,
    timeout: timeout ?? appConfig.apiTimeoutMs,
  });

  return {
    data: response.data?.data ?? null,
    meta: response.data?.meta ?? null,
  };
};

export const apiRequest = {
  get: (path, options) => runRequest('GET', path, options),
  post: (path, body, options) => runRequest('POST', path, { ...options, body }),
  patch: (path, body, options) => runRequest('PATCH', path, { ...options, body }),
  put: (path, body, options) => runRequest('PUT', path, { ...options, body }),
  delete: (path, options) => runRequest('DELETE', path, options),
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
