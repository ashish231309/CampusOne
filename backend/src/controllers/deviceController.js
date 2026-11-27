import { deviceService as defaultService } from '../services/deviceService.js';
import { sendCreated, sendSuccess } from '../utils/response.js';

export const createDeviceController = (service = defaultService) => ({
  list: async (_req, res, next) => {
    try {
      const devices = await service.list();
      return sendSuccess(res, { devices });
    } catch (error) {
      return next(error);
    }
  },
  create: async (req, res, next) => {
    try {
      const result = await service.create(req.body, req.user);
      return sendCreated(res, result, { message: 'Biometric device registered.' });
    } catch (error) {
      return next(error);
    }
  },
  update: async (req, res, next) => {
    try {
      const result = await service.update(req.validated.params.id, req.body, req.user);
      return sendSuccess(res, result, { message: 'Device updated.' });
    } catch (error) {
      return next(error);
    }
  },
  remove: async (req, res, next) => {
    try {
      await service.remove(req.validated.params.id, req.user);
      return sendSuccess(res, { deleted: true }, { message: 'Device removed.' });
    } catch (error) {
      return next(error);
    }
  },
});

export const deviceController = createDeviceController();
