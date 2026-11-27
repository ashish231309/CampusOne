import { env } from '../config/env.js';
import { authService, serialiseUser } from '../services/authService.js';
import { clearRefreshCookie, readRefreshCookie, setRefreshCookie } from '../utils/cookies.js';
import { sendSuccess } from '../utils/response.js';

const isMobileClient = (req) => {
  const header = String(req.headers['x-client-type'] ?? '')
    .trim()
    .toLowerCase();
  const bodyType = String(req.body?.clientType ?? '')
    .trim()
    .toLowerCase();
  return header === 'mobile' || bodyType === 'mobile';
};

export const createAuthController = (service = authService) => ({
  login: async (req, res) => {
    const { email, password } = req.body;
    const mobile = isMobileClient(req);

    const result = await service.login({
      email,
      password,
      userAgent: req.get('user-agent') ?? null,
      ipAddress: req.ip ?? null,
    });

    const payload = {
      user: result.user,
      accessToken: result.accessToken,
      tokenType: 'Bearer',
      expiresIn: env.jwt.accessExpiresIn,
    };

    if (mobile) {
      // Mobile clients store the refresh token in hardware-backed secure storage.
      payload.refreshToken = result.refreshToken;
    } else {
      // Web clients keep the refresh token strictly inside an httpOnly cookie.
      setRefreshCookie(res, result.refreshToken);
    }

    return sendSuccess(res, payload);
  },

  refresh: async (req, res) => {
    const mobile = isMobileClient(req);
    const rawRefreshToken = mobile
      ? req.body?.refreshToken ?? null
      : readRefreshCookie(req) ?? req.body?.refreshToken ?? null;

    const result = await service.refreshSession({
      rawRefreshToken,
      userAgent: req.get('user-agent') ?? null,
      ipAddress: req.ip ?? null,
    });

    const payload = {
      user: result.user,
      accessToken: result.accessToken,
      tokenType: 'Bearer',
      expiresIn: env.jwt.accessExpiresIn,
    };

    if (mobile) {
      payload.refreshToken = result.refreshToken;
    } else {
      setRefreshCookie(res, result.refreshToken);
    }

    return sendSuccess(res, payload);
  },

  logout: async (req, res) => {
    const rawRefreshToken = readRefreshCookie(req) ?? req.body?.refreshToken ?? null;

    await service.logout({
      rawRefreshToken,
      actorUserId: req.user?.id ?? null,
      ipAddress: req.ip ?? null,
    });

    clearRefreshCookie(res);

    return sendSuccess(res, { message: 'Signed out successfully.' });
  },

  me: async (req, res) => sendSuccess(res, { user: serialiseUser(req.user) }),

  changePassword: async (req, res) => {
    const result = await service.changePassword({
      userId: req.user.id,
      currentPassword: req.body.currentPassword,
      newPassword: req.body.newPassword,
      ipAddress: req.ip ?? null,
    });
    return sendSuccess(res, result);
  },
});

export const authController = createAuthController();
