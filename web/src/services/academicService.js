import { api, apiRequest } from './apiClient.js';

export const academicService = {
  // Departments
  async listDepartments(query = {}, options = {}) {
    const data = await api.get('/departments', { ...options, query });
    return data?.departments ?? [];
  },
  async createDepartment(payload) {
    const data = await api.post('/departments', payload);
    return data?.department;
  },
  async updateDepartment(id, payload) {
    const data = await api.patch(`/departments/${id}`, payload);
    return data?.department;
  },
  async deleteDepartment(id) {
    return api.delete(`/departments/${id}`);
  },

  // Classes (Course / Branch / Year / Section cohorts)
  async listClasses(query = {}, options = {}) {
    const data = await api.get('/classes', { ...options, query });
    return data?.classes ?? [];
  },
  async getClass(id, options = {}) {
    const data = await api.get(`/classes/${id}`, options);
    return data?.class;
  },
  async createClass(payload) {
    const data = await api.post('/classes', payload);
    return data?.class;
  },
  async updateClass(id, payload) {
    const data = await api.patch(`/classes/${id}`, payload);
    return data?.class;
  },
  async deleteClass(id) {
    return api.delete(`/classes/${id}`);
  },

  // Courses
  async listCourses(query = {}, options = {}) {
    const data = await api.get('/courses', { ...options, query });
    return data?.courses ?? [];
  },
  async createCourse(payload) {
    const data = await api.post('/courses', payload);
    return data?.course;
  },
  async updateCourse(id, payload) {
    const data = await api.patch(`/courses/${id}`, payload);
    return data?.course;
  },
  async deleteCourse(id) {
    return api.delete(`/courses/${id}`);
  },

  // Faculty
  async listFaculty(query = {}, options = {}) {
    const data = await api.get('/faculty', { ...options, query });
    return data?.faculty ?? [];
  },
  async createFaculty(payload) {
    const data = await api.post('/faculty', payload);
    return data?.faculty;
  },
  async updateFaculty(id, payload) {
    const data = await api.patch(`/faculty/${id}`, payload);
    return data?.faculty;
  },
  async deleteFaculty(id) {
    return api.delete(`/faculty/${id}`);
  },

  // Students
  async listStudents(query = {}, options = {}) {
    const { data, meta } = await apiRequest.get('/students', { ...options, query });
    return {
      students: data?.students ?? [],
      meta: meta ?? { page: 1, limit: 20, total: 0, totalPages: 1 },
    };
  },
  async getStudent(id, options = {}) {
    const data = await api.get(`/students/${id}`, options);
    return data?.student;
  },
  async getSelfStudent(options = {}) {
    const data = await api.get('/students/me', options);
    return data?.student;
  },
  async updateSelfStudent(payload) {
    const data = await api.patch('/students/me', payload);
    return data?.student;
  },
  async createStudent(payload) {
    const data = await api.post('/students', payload);
    return data?.student;
  },
  async updateStudent(id, payload) {
    const data = await api.patch(`/students/${id}`, payload);
    return data?.student;
  },
  async deleteStudent(id) {
    return api.delete(`/students/${id}`);
  },
};
