import { attendanceService as defaultService } from '../services/attendanceService.js';
import { sendCreated, sendSuccess } from '../utils/response.js';

export const createAttendanceController = (service = defaultService) => ({
  summary: async (req, res, next) => {
    try {
      const data = await service.getSummary(req.validated?.query ?? req.query, req.user);
      return sendSuccess(res, data);
    } catch (error) {
      return next(error);
    }
  },

  list: async (req, res, next) => {
    try {
      const records = await service.list(req.validated?.query ?? req.query, req.user);
      return sendSuccess(res, { records });
    } catch (error) {
      return next(error);
    }
  },

  roster: async (req, res, next) => {
    try {
      const data = await service.getRoster(req.validated?.query ?? req.query, req.user);
      return sendSuccess(res, data);
    } catch (error) {
      return next(error);
    }
  },

  markManual: async (req, res, next) => {
    try {
      const result = await service.markManual(req.body, req.user);
      return sendCreated(res, result, { message: 'Attendance recorded successfully.' });
    } catch (error) {
      return next(error);
    }
  },

  biometricWebhook: async (req, res, next) => {
    try {
      const deviceApiKey = req.get('x-device-api-key');
      const result = await service.recordBiometricPunch(req.body, deviceApiKey);
      return sendCreated(res, result, { message: 'Biometric attendance punch recorded.' });
    } catch (error) {
      return next(error);
    }
  },
});

export const attendanceController = createAttendanceController();
