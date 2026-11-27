import { studentService } from '../services/studentService.js';
import { sendCreated, sendSuccess } from '../utils/response.js';

export const createStudentController = (service = studentService) => ({
  list: async (req, res) => {
    const { items, meta } = await service.list(req.validated?.query ?? {}, req.user);
    return sendSuccess(res, { students: items }, { meta });
  },

  getSelf: async (req, res) => {
    const student = await service.getSelfProfile(req.user);
    return sendSuccess(res, { student });
  },

  updateSelf: async (req, res) => {
    const student = await service.updateSelfProfile(req.body, req.user);
    return sendSuccess(res, { student });
  },

  getById: async (req, res) => {
    const student = await service.getById(req.validated.params.id, req.user);
    return sendSuccess(res, { student });
  },

  create: async (req, res) => {
    const student = await service.create(req.body, req.user);
    return sendCreated(res, { student });
  },

  update: async (req, res) => {
    const student = await service.update(req.validated.params.id, req.body, req.user);
    return sendSuccess(res, { student });
  },

  remove: async (req, res) => {
    const result = await service.remove(req.validated.params.id, req.user);
    return sendSuccess(res, result);
  },
});

export const studentController = createStudentController();
