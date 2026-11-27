import { api, apiRequest } from './apiClient.js';

export const authorityAdminService = {
  async getAnalyticsOverview(options = {}) {
    const data = await api.get('/analytics/overview', options);
    return data?.overview ?? null;
  },

  async listDisciplinaryLogs(query = {}, options = {}) {
    const data = await api.get('/disciplinary', { ...options, query });
    return data?.logs ?? [];
  },

  async createDisciplinaryAction(payload) {
    const data = await api.post('/disciplinary', payload);
    return data?.log;
  },

  async listAuditLogs(query = {}, options = {}) {
    return apiRequest.get('/admin/audit-logs', { ...options, query });
  },

  async getSystemHealth(options = {}) {
    const data = await api.get('/admin/system-health', options);
    return data?.health ?? null;
  },

  async executeRecordOverride(payload) {
    const data = await api.post('/admin/overrides', payload);
    return data?.override;
  },
};
