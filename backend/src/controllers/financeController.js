import { financeService as defaultService } from '../services/financeService.js';
import { sendCreated, sendSuccess } from '../utils/response.js';

export const createFinanceController = (service = defaultService) => ({
  listFees: async (req, res, next) => {
    try {
      const data = await service.listFees(req.validated?.query ?? req.query, req.user);
      return sendSuccess(res, data);
    } catch (error) {
      return next(error);
    }
  },
  createFee: async (req, res, next) => {
    try {
      const fee = await service.createFee(req.body, req.user);
      return sendCreated(res, { fee }, { message: 'Fee invoice created.' });
    } catch (error) {
      return next(error);
    }
  },
  recordPayment: async (req, res, next) => {
    try {
      const fee = await service.recordPayment(req.validated.params.id, req.body, req.user);
      return sendCreated(res, { fee }, { message: 'Payment recorded.' });
    } catch (error) {
      return next(error);
    }
  },

  listFines: async (req, res, next) => {
    try {
      const data = await service.listFines(req.validated?.query ?? req.query, req.user);
      return sendSuccess(res, data);
    } catch (error) {
      return next(error);
    }
  },
  createFine: async (req, res, next) => {
    try {
      const fine = await service.createFine(req.body, req.user);
      return sendCreated(res, { fine }, { message: 'Fine imposed and student notified.' });
    } catch (error) {
      return next(error);
    }
  },
  updateFine: async (req, res, next) => {
    try {
      const fine = await service.updateFine(req.validated.params.id, req.body, req.user);
      return sendSuccess(res, { fine }, { message: 'Fine updated.' });
    } catch (error) {
      return next(error);
    }
  },

  listExamForms: async (req, res, next) => {
    try {
      const examForms = await service.listExamForms(req.validated?.query ?? req.query, req.user);
      return sendSuccess(res, { examForms });
    } catch (error) {
      return next(error);
    }
  },
  submitExamForm: async (req, res, next) => {
    try {
      const examForm = await service.submitExamForm(req.body, req.user);
      return sendCreated(res, { examForm }, { message: 'Exam form submitted.' });
    } catch (error) {
      return next(error);
    }
  },
  reviewExamForm: async (req, res, next) => {
    try {
      const examForm = await service.reviewExamForm(req.validated.params.id, req.body, req.user);
      return sendSuccess(res, { examForm }, { message: `Exam form ${examForm.status}.` });
    } catch (error) {
      return next(error);
    }
  },
});

export const financeController = createFinanceController();
