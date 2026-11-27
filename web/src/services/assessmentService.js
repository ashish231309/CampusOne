import { api } from './apiClient.js';

export const assessmentService = {
  // Exams & Marks
  async listExams(query = {}, options = {}) {
    const data = await api.get('/marks/exams', { ...options, query });
    return data?.exams ?? [];
  },
  async createExam(payload) {
    const data = await api.post('/marks/exams', payload);
    return data?.exam;
  },
  async listMarks(query = {}, options = {}) {
    const data = await api.get('/marks', { ...options, query });
    return data?.results ?? [];
  },
  async upsertBulkMarks(payload) {
    return api.post('/marks/bulk', payload);
  },

  // Anti-Cheat Assessments
  async listAssessments(options = {}) {
    const data = await api.get('/assessments', options);
    return data?.assessments ?? [];
  },
  async createAssessment(payload) {
    const data = await api.post('/assessments', payload);
    return data?.assessment;
  },
  async startAssessment(id) {
    return api.post(`/assessments/${id}/start`);
  },
  async flagEvent(id, payload) {
    return api.post(`/assessments/${id}/flag-event`, payload);
  },
  async submitAssessment(id, answers) {
    return api.post(`/assessments/${id}/submit`, { answers });
  },
  async listAttempts(id) {
    return api.get(`/assessments/${id}/attempts`);
  },
  async gradeSubjective(attemptId, subjective_score) {
    const data = await api.patch(`/assessments/attempts/${attemptId}/grade`, {
      subjective_score,
    });
    return data?.attempt;
  },
};
