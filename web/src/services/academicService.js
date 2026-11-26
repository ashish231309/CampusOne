import { api } from './apiClient.js';

export const academicService = {
  listDepartments: async (query, options) => {
    const data = await api.get('/departments', { ...options, query });
    return data?.departments ?? [];
  },

  listCourses: async (query, options) => {
    const data = await api.get('/courses', { ...options, query });
    return data?.courses ?? [];
  },

  listFaculty: async (query, options) => {
    const data = await api.get('/faculty', { ...options, query });
    return data?.faculty ?? [];
  },
};
