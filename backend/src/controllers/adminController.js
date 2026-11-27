import { adminService } from '../services/adminService.js';
import { sendSuccess } from '../utils/response.js';

export const createAdminController = (service = adminService) => ({
  listAuditLogs: async (req, res) => {
    const query = req.validated?.query ?? req.query;
    const { logs, meta } = await service.listAuditLogs(query);
    return sendSuccess(res, { logs }, 200, meta);
  },

  systemHealth: async (_req, res) => {
    const health = await service.getSystemHealth();
    return sendSuccess(res, { health });
  },

  overrideRecord: async (req, res) => {
    const override = await service.executeRecordOverride(req.user, req.body);
    return sendSuccess(res, { override });
  },
});

export const adminController = createAdminController();
