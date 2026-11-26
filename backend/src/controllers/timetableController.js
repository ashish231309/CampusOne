import { timetableService } from '../services/timetableService.js';
import { sendCreated, sendSuccess } from '../utils/response.js';

export const createTimetableController = (service = timetableService) => ({
  list: async (req, res) => {
    const slots = await service.list(req.validated?.query ?? {}, req.user);
    return sendSuccess(res, { slots });
  },

  getById: async (req, res) => {
    const slot = await service.getById(req.validated.params.id, req.user);
    return sendSuccess(res, { slot });
  },

  create: async (req, res) => {
    const slot = await service.create(req.body, req.user);
    return sendCreated(res, { slot });
  },

  update: async (req, res) => {
    const slot = await service.update(req.validated.params.id, req.body, req.user);
    return sendSuccess(res, { slot });
  },

  remove: async (req, res) => {
    const result = await service.remove(req.validated.params.id, req.user);
    return sendSuccess(res, result);
  },
});

export const timetableController = createTimetableController();
