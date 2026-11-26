import { departmentService } from '../services/departmentService.js';
import { sendCreated, sendSuccess } from '../utils/response.js';

export const createDepartmentController = (service = departmentService) => ({
  list: async (req, res) => {
    const departments = await service.list(req.validated?.query ?? {});
    return sendSuccess(res, { departments });
  },

  getById: async (req, res) => {
    const department = await service.getById(req.validated.params.id);
    return sendSuccess(res, { department });
  },

  create: async (req, res) => {
    const department = await service.create(req.body, req.user);
    return sendCreated(res, { department });
  },

  update: async (req, res) => {
    const department = await service.update(req.validated.params.id, req.body, req.user);
    return sendSuccess(res, { department });
  },

  remove: async (req, res) => {
    const result = await service.remove(req.validated.params.id, req.user);
    return sendSuccess(res, result);
  },
});

export const departmentController = createDepartmentController();
