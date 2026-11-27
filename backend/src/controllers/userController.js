import { userService } from '../services/userService.js';
import { sendCreated, sendSuccess } from '../utils/response.js';

export const createUserController = (service = userService) => ({
  list: async (req, res) => {
    const users = await service.list(req.validated?.query ?? {});
    return sendSuccess(res, { users });
  },

  getById: async (req, res) => {
    const user = await service.getById(req.validated.params.id);
    return sendSuccess(res, { user });
  },

  create: async (req, res) => {
    const user = await service.create(req.body, req.user);
    return sendCreated(res, { user });
  },

  update: async (req, res) => {
    const user = await service.update(req.validated.params.id, req.body, req.user);
    return sendSuccess(res, { user });
  },

  resetPassword: async (req, res) => {
    const result = await service.resetPassword(req.validated.params.id, req.body, req.user);
    return sendSuccess(res, result);
  },

  remove: async (req, res) => {
    const result = await service.remove(req.validated.params.id, req.user);
    return sendSuccess(res, result);
  },
});

export const userController = createUserController();
