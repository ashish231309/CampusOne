import { marksService as defaultService } from '../services/marksService.js';
import { sendCreated, sendSuccess } from '../utils/response.js';

export const createMarksController = (service = defaultService) => ({
  listExams: async (req, res, next) => {
    try {
      const exams = await service.listExams(req.validated?.query ?? req.query, req.user);
      return sendSuccess(res, { exams });
    } catch (error) {
      return next(error);
    }
  },
  createExam: async (req, res, next) => {
    try {
      const exam = await service.createExam(req.body, req.user);
      return sendCreated(res, { exam }, { message: 'Exam created.' });
    } catch (error) {
      return next(error);
    }
  },
  listMarks: async (req, res, next) => {
    try {
      const results = await service.listMarks(req.validated?.query ?? req.query, req.user);
      return sendSuccess(res, { results });
    } catch (error) {
      return next(error);
    }
  },
  upsertBulkMarks: async (req, res, next) => {
    try {
      const data = await service.upsertBulkMarks(req.body, req.user);
      return sendCreated(res, data, { message: `Saved marks for ${data.savedCount} student(s).` });
    } catch (error) {
      return next(error);
    }
  },
});

export const marksController = createMarksController();
