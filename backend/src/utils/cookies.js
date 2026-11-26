import { env } from '../config/env.js';

const buildCookieOptions = () => {
  const options = {
    httpOnly: true,
    secure: env.cookie.secure,
    sameSite: env.cookie.sameSite,
    path: `${env.apiPrefix}/auth`,
    maxAge: env.jwt.refreshExpiresMs,
  };

  if (env.cookie.domain) {
    options.domain = env.cookie.domain;
  }

  return options;
};

export const setRefreshCookie = (res, refreshToken) => {
  res.cookie(env.cookie.refreshName, refreshToken, buildCookieOptions());
};

export const clearRefreshCookie = (res) => {
  const { maxAge: _ignored, ...clearOptions } = buildCookieOptions();
  res.clearCookie(env.cookie.refreshName, clearOptions);
};

export const readRefreshCookie = (req) => req.cookies?.[env.cookie.refreshName] ?? null;
