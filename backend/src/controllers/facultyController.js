import { facultyService } from '../services/facultyService.js';
import { sendCreated, sendSuccess } from '../utils/response.js';

export const createFacultyController = (service = facultyService) => ({
  list: async (req, res) => {
    const faculty = await service.list(req.validated?.query ?? {}, req.user);
    return sendSuccess(res, { faculty });
  },

  getById: async (req, res) => {
    const member = await service.getById(req.validated.params.id, req.user);
    return sendSuccess(res, { faculty: member });
  },

  create: async (req, res) => {
    const member = await service.create(req.body, req.user);
    return sendCreated(res, { faculty: member });
  },

  update: async (req, res) => {
    const member = await service.update(req.validated.params.id, req.body, req.user);
    return sendSuccess(res, { faculty: member });
  },

  remove: async (req, res) => {
    const result = await service.remove(req.validated.params.id, req.user);
    return sendSuccess(res, result);
  },
});

export const facultyController = createFacultyController();
