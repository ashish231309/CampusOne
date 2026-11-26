import { mobileEnv } from '../config/env';
import { tokenStorage } from './tokenStorage';

const MOBILE_HEADERS = {
  Accept: 'application/json',
  'Content-Type': 'application/json',
  'X-Client-Type': 'mobile',
};

const parseResponse = async (response) => {
  const text = await response.text();
  const payload = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const message =
      payload?.error?.message || `Request failed with status ${response.status}.`;
    const error = new Error(message);
    error.status = response.status;
    error.code = payload?.error?.code || 'REQUEST_FAILED';
    error.details = payload?.error?.details || null;
    throw error;
  }

  return payload?.data ?? null;
};

export const authApi = {
  async login({ email, password }) {
    const response = await fetch(`${mobileEnv.apiBaseUrl}/auth/login`, {
      method: 'POST',
      headers: MOBILE_HEADERS,
      body: JSON.stringify({ email, password, clientType: 'mobile' }),
    });

    const data = await parseResponse(response);
    await tokenStorage.saveTokens({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
    });
    return data;
  },

  async refresh() {
    const refreshToken = await tokenStorage.getRefreshToken();
    if (!refreshToken) {
      throw new Error('No stored refresh token found.');
    }

    const response = await fetch(`${mobileEnv.apiBaseUrl}/auth/refresh`, {
      method: 'POST',
      headers: MOBILE_HEADERS,
      body: JSON.stringify({ refreshToken, clientType: 'mobile' }),
    });

    const data = await parseResponse(response);
    await tokenStorage.saveTokens({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
    });
    return data;
  },

  async me() {
    const accessToken = await tokenStorage.getAccessToken();
    if (!accessToken) {
      throw new Error('Not signed in.');
    }

    const response = await fetch(`${mobileEnv.apiBaseUrl}/auth/me`, {
      method: 'GET',
      headers: {
        ...MOBILE_HEADERS,
        Authorization: `Bearer ${accessToken}`,
      },
    });

    return parseResponse(response);
  },

  async logout() {
    const refreshToken = await tokenStorage.getRefreshToken();
    try {
      await fetch(`${mobileEnv.apiBaseUrl}/auth/logout`, {
        method: 'POST',
        headers: MOBILE_HEADERS,
        body: JSON.stringify(refreshToken ? { refreshToken } : {}),
      });
    } finally {
      await tokenStorage.clearTokens();
    }
  },
};
