import { api } from './apiClient.js';

export const userService = {
  async list(query = {}, options = {}) {
    const data = await api.get('/users', { ...options, query });
    return data?.users ?? [];
  },

  async getById(id, options = {}) {
    const data = await api.get(`/users/${id}`, options);
    return data?.user;
  },

  async create(payload) {
    const data = await api.post('/users', payload);
    return data?.user;
  },

  async update(id, payload) {
    const data = await api.patch(`/users/${id}`, payload);
    return data?.user;
  },

  async resetPassword(id, newPassword) {
    return api.patch(`/users/${id}/password`, { newPassword });
  },

  async remove(id) {
    return api.delete(`/users/${id}`);
  },
};
