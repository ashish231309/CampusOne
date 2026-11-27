import { disciplinaryService } from '../services/disciplinaryService.js';
import { sendCreated, sendSuccess } from '../utils/response.js';

export const createDisciplinaryController = (service = disciplinaryService) => ({
  list: async (req, res) => {
    const query = req.validated?.query ?? req.query;
    const logs = await service.listDisciplinaryLogs(req.user, query);
    return sendSuccess(res, { logs });
  },

  create: async (req, res) => {
    const log = await service.applyDisciplinaryAction(req.user, req.body);
    return sendCreated(res, { log });
  },
});

export const disciplinaryController = createDisciplinaryController();
