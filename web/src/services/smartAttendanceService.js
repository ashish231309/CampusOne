import { api } from './apiClient.js';

export const smartAttendanceService = {
  // Devices
  async listDevices(options = {}) {
    const data = await api.get('/devices', options);
    return data?.devices ?? [];
  },
  async createDevice(payload) {
    return api.post('/devices', payload);
  },
  async updateDevice(id, payload) {
    return api.patch(`/devices/${id}`, payload);
  },
  async deleteDevice(id) {
    return api.delete(`/devices/${id}`);
  },
  async simulateBiometricPunch(payload, deviceApiKey) {
    const response = await fetch('/api/attendance/biometric', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Device-Api-Key': deviceApiKey,
      },
      body: JSON.stringify(payload),
    });
    const json = await response.json();
    if (!response.ok) {
      throw new Error(json?.error?.message || 'Biometric webhook rejected.');
    }
    return json?.data;
  },

  // Events & QR + Geofencing
  async listEvents(options = {}) {
    const data = await api.get('/events', options);
    return data?.events ?? [];
  },
  async getEvent(id, options = {}) {
    const data = await api.get(`/events/${id}`, options);
    return data?.event;
  },
  async createEvent(payload) {
    const data = await api.post('/events', payload);
    return data?.event;
  },
  async deleteEvent(id) {
    return api.delete(`/events/${id}`);
  },
  async issueQrToken(id) {
    return api.get(`/events/${id}/qr-token`);
  },
  async scanEventQr(id, payload) {
    return api.post(`/events/${id}/scan`, payload);
  },
  async listAttendees(id) {
    return api.get(`/events/${id}/attendees`);
  },
};
