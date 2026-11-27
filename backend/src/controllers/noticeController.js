import { noticeService as defaultService } from '../services/noticeService.js';
import { sendCreated, sendSuccess } from '../utils/response.js';

export const createNoticeController = (service = defaultService) => ({
  list: async (req, res, next) => {
    try {
      const data = await service.list(req.validated?.query ?? req.query, req.user);
      return sendSuccess(res, data);
    } catch (error) {
      return next(error);
    }
  },

  create: async (req, res, next) => {
    try {
      const notice = await service.create(req.body, req.user);
      return sendCreated(res, { notice }, { message: 'Notice published and pushed live.' });
    } catch (error) {
      return next(error);
    }
  },

  markRead: async (req, res, next) => {
    try {
      const data = await service.markRead(req.validated.params.id, req.user);
      return sendSuccess(res, data);
    } catch (error) {
      return next(error);
    }
  },

  markAllRead: async (req, res, next) => {
    try {
      const data = await service.markAllRead(req.user);
      return sendSuccess(res, data, { message: 'All notices marked as read.' });
    } catch (error) {
      return next(error);
    }
  },

  remove: async (req, res, next) => {
    try {
      await service.remove(req.validated.params.id, req.user);
      return sendSuccess(res, { deleted: true }, { message: 'Notice deleted.' });
    } catch (error) {
      return next(error);
    }
  },
});

export const noticeController = createNoticeController();
