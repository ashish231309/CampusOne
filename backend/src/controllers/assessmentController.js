import { assessmentService as defaultService } from '../services/assessmentService.js';
import { sendCreated, sendSuccess } from '../utils/response.js';

export const createAssessmentController = (service = defaultService) => ({
  list: async (req, res, next) => {
    try {
      const assessments = await service.list(req.user);
      return sendSuccess(res, { assessments });
    } catch (error) {
      return next(error);
    }
  },
  create: async (req, res, next) => {
    try {
      const assessment = await service.create(req.body, req.user);
      return sendCreated(res, { assessment }, { message: 'Proctored assessment created.' });
    } catch (error) {
      return next(error);
    }
  },
  start: async (req, res, next) => {
    try {
      const data = await service.startAttempt(req.validated.params.id, req.user);
      return sendCreated(res, data, { message: 'Assessment started. Server timer active.' });
    } catch (error) {
      return next(error);
    }
  },
  flagEvent: async (req, res, next) => {
    try {
      const data = await service.flagEvent(req.validated.params.id, req.body, req.user);
      return sendSuccess(res, data, {
        message: data.auto_submitted
          ? 'Strike limit reached. Assessment has been automatically submitted.'
          : `Proctoring strike recorded (${data.strikes}/${data.strike_limit}).`,
      });
    } catch (error) {
      return next(error);
    }
  },
  submit: async (req, res, next) => {
    try {
      const data = await service.submitAttempt(req.validated.params.id, req.body, req.user);
      return sendSuccess(res, data, { message: 'Assessment submitted.' });
    } catch (error) {
      return next(error);
    }
  },
  attempts: async (req, res, next) => {
    try {
      const data = await service.listAttempts(req.validated.params.id);
      return sendSuccess(res, data);
    } catch (error) {
      return next(error);
    }
  },
  gradeSubjective: async (req, res, next) => {
    try {
      const attempt = await service.gradeSubjective(req.validated.params.attemptId, req.body, req.user);
      return sendSuccess(res, { attempt }, { message: 'Subjective grade saved.' });
    } catch (error) {
      return next(error);
    }
  },
});

export const assessmentController = createAssessmentController();
