import { api } from './apiClient.js';

export const noticeService = {
  async list(query = {}, options = {}) {
    return api.get('/notices', { ...options, query });
  },
  async create(payload) {
    const data = await api.post('/notices', payload);
    return data?.notice;
  },
  async markRead(id) {
    return api.post(`/notices/${id}/read`);
  },
  async markAllRead() {
    return api.post('/notices/read-all');
  },
  async remove(id) {
    return api.delete(`/notices/${id}`);
  },
};
