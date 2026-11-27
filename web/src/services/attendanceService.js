import { api } from './apiClient.js';

export const attendanceService = {
  async getSummary(query = {}, options = {}) {
    return api.get('/attendance/summary', { ...options, query });
  },

  async list(query = {}, options = {}) {
    const data = await api.get('/attendance', { ...options, query });
    return data?.records ?? [];
  },

  async getRoster(query = {}, options = {}) {
    return api.get('/attendance/roster', { ...options, query });
  },

  async markManual(payload) {
    return api.post('/attendance/manual', payload);
  },
};
