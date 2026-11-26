import { courseService } from '../services/courseService.js';
import { sendCreated, sendSuccess } from '../utils/response.js';

export const createCourseController = (service = courseService) => ({
  list: async (req, res) => {
    const courses = await service.list(req.validated?.query ?? {}, req.user);
    return sendSuccess(res, { courses });
  },

  getById: async (req, res) => {
    const course = await service.getById(req.validated.params.id, req.user);
    return sendSuccess(res, { course });
  },

  create: async (req, res) => {
    const course = await service.create(req.body, req.user);
    return sendCreated(res, { course });
  },

  update: async (req, res) => {
    const course = await service.update(req.validated.params.id, req.body, req.user);
    return sendSuccess(res, { course });
  },

  remove: async (req, res) => {
    const result = await service.remove(req.validated.params.id, req.user);
    return sendSuccess(res, result);
  },
});

export const courseController = createCourseController();
