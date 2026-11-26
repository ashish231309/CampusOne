import { api } from './apiClient.js';

export const timetableService = {
  list: async (query, options) => {
    const data = await api.get('/timetable', { ...options, query });
    return data?.slots ?? [];
  },

  getById: async (id, options) => {
    const data = await api.get(`/timetable/${id}`, options);
    return data?.slot ?? null;
  },

  create: async (payload) => {
    const data = await api.post('/timetable', payload);
    return data?.slot ?? null;
  },

  update: async (id, payload) => {
    const data = await api.patch(`/timetable/${id}`, payload);
    return data?.slot ?? null;
  },

  remove: (id) => api.delete(`/timetable/${id}`),
};
