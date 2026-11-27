import { api } from './apiClient.js';

export const authService = {
  login: (credentials) => api.post('/auth/login', credentials),
  refresh: () => api.post('/auth/refresh', {}),
  logout: () => api.post('/auth/logout', {}),
  me: (options) => api.get('/auth/me', options),
  health: (options) => api.get('/health', options),
  changePassword: (payload) => api.post('/auth/change-password', payload),
};
