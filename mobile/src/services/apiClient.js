import { mobileEnv } from '../config/env';
import { tokenStorage } from './tokenStorage';
import { authApi } from './authApi';

let runtimeBaseUrl = mobileEnv.apiBaseUrl;

export const setApiBaseUrl = (url) => {
  if (url && url.trim()) {
    runtimeBaseUrl = url.trim().replace(/\/+$/, '');
  }
};

export const getApiBaseUrl = () => runtimeBaseUrl;

async function rawRequest(path, { method = 'GET', body = null, retry = true } = {}) {
  const accessToken = await tokenStorage.getAccessToken();
  const res = await fetch(`${runtimeBaseUrl}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Client-Type': 'mobile',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  if (res.status === 401 && retry) {
    try {
      await authApi.refresh();
      return rawRequest(path, { method, body, retry: false });
    } catch {
      await tokenStorage.clearTokens();
      throw new Error('Session expired. Please sign in again.');
    }
  }

  const text = await res.text();
  const payload = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const err = new Error(payload?.error?.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = payload?.error?.code;
    throw err;
  }
  return payload?.data ?? null;
}

export const mobileApi = {
  get: (path) => rawRequest(path, { method: 'GET' }),
  post: (path, body) => rawRequest(path, { method: 'POST', body }),
  patch: (path, body) => rawRequest(path, { method: 'PATCH', body }),
  delete: (path) => rawRequest(path, { method: 'DELETE' }),
};
