import { eventService as defaultService } from '../services/eventService.js';
import { sendCreated, sendSuccess } from '../utils/response.js';

export const createEventController = (service = defaultService) => ({
  list: async (_req, res, next) => {
    try {
      const events = await service.list();
      return sendSuccess(res, { events });
    } catch (error) {
      return next(error);
    }
  },
  getById: async (req, res, next) => {
    try {
      const event = await service.getById(req.validated.params.id);
      return sendSuccess(res, { event });
    } catch (error) {
      return next(error);
    }
  },
  create: async (req, res, next) => {
    try {
      const event = await service.create(req.body, req.user);
      return sendCreated(res, { event }, { message: 'Campus event created.' });
    } catch (error) {
      return next(error);
    }
  },
  remove: async (req, res, next) => {
    try {
      await service.remove(req.validated.params.id, req.user);
      return sendSuccess(res, { deleted: true }, { message: 'Event deleted.' });
    } catch (error) {
      return next(error);
    }
  },
  qrToken: async (req, res, next) => {
    try {
      const data = await service.issueQrToken(req.validated.params.id, req.user);
      return sendSuccess(res, data);
    } catch (error) {
      return next(error);
    }
  },
  scan: async (req, res, next) => {
    try {
      const data = await service.scanQr(req.validated.params.id, req.body, req.user);
      return sendCreated(res, data, { message: 'Event attendance verified via QR + GPS geofence.' });
    } catch (error) {
      return next(error);
    }
  },
  attendees: async (req, res, next) => {
    try {
      const data = await service.listAttendees(req.validated.params.id);
      return sendSuccess(res, data);
    } catch (error) {
      return next(error);
    }
  },
});

export const eventController = createEventController();
