import { analyticsService } from '../services/analyticsService.js';
import { sendSuccess } from '../utils/response.js';

export const createAnalyticsController = (service = analyticsService) => ({
  overview: async (req, res) => {
    const overview = await service.getOverview(req.user);
    return sendSuccess(res, { overview });
  },
});

export const analyticsController = createAnalyticsController();
