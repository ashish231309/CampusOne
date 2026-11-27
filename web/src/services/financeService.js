import { api } from './apiClient.js';

export const financeService = {
  async listFees(query = {}, options = {}) {
    return api.get('/fees', { ...options, query });
  },
  async createFee(payload) {
    const data = await api.post('/fees', payload);
    return data?.fee;
  },
  async recordPayment(feeId, payload) {
    const data = await api.post(`/fees/${feeId}/payments`, payload);
    return data?.fee;
  },

  async listFines(query = {}, options = {}) {
    return api.get('/fines', { ...options, query });
  },
  async createFine(payload) {
    const data = await api.post('/fines', payload);
    return data?.fine;
  },
  async updateFine(id, payload) {
    const data = await api.patch(`/fines/${id}`, payload);
    return data?.fine;
  },

  async listExamForms(query = {}, options = {}) {
    const data = await api.get('/exam-forms', { ...options, query });
    return data?.examForms ?? [];
  },
  async submitExamForm(payload) {
    const data = await api.post('/exam-forms', payload);
    return data?.examForm;
  },
  async reviewExamForm(id, payload) {
    const data = await api.patch(`/exam-forms/${id}`, payload);
    return data?.examForm;
  },
};
