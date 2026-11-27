import { classService } from '../services/classService.js';
import { sendCreated, sendSuccess } from '../utils/response.js';

export const createClassController = (service = classService) => ({
  list: async (req, res) => {
    const classes = await service.list(req.validated?.query ?? {}, req.user);
    return sendSuccess(res, { classes });
  },

  getById: async (req, res) => {
    const classSection = await service.getById(req.validated.params.id, req.user);
    return sendSuccess(res, { class: classSection });
  },

  create: async (req, res) => {
    const classSection = await service.create(req.body, req.user);
    return sendCreated(res, { class: classSection });
  },

  update: async (req, res) => {
    const classSection = await service.update(req.validated.params.id, req.body, req.user);
    return sendSuccess(res, { class: classSection });
  },

  remove: async (req, res) => {
    const result = await service.remove(req.validated.params.id, req.user);
    return sendSuccess(res, result);
  },
});

export const classController = createClassController();
