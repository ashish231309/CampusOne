import { useCallback, useEffect, useMemo, useState } from 'react';

import { AuthContext } from './authContext.js';
import { authService } from '../services/authService.js';
import { authToken, onUnauthorized } from '../services/apiClient.js';

/**
 * Stage 1 web session provider.
 *
 * Keeps the access token strictly in memory and restores sessions on reload
 * via the httpOnly refresh cookie (`POST /api/auth/refresh`).
 */
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [sessionEndedReason, setSessionEndedReason] = useState(null);

  useEffect(() => {
    const unsubscribe = onUnauthorized(() => {
      setUser(null);
      setSessionEndedReason('expired');
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      try {
        const result = await authService.refresh();
        if (!active) return;
        authToken.set(result?.accessToken ?? null);
        setUser(result?.user ?? null);
      } catch {
        if (!active) return;
        authToken.clear();
        setUser(null);
      } finally {
        if (active) setIsInitializing(false);
      }
    };

    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const result = await authService.login(credentials);
    authToken.set(result?.accessToken ?? null);
    setUser(result?.user ?? null);
    setSessionEndedReason(null);
    return result;
  }, []);

  const refresh = useCallback(async () => {
    const result = await authService.refresh();
    authToken.set(result?.accessToken ?? null);
    setUser(result?.user ?? null);
    return result;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      authToken.clear();
      setUser(null);
      setSessionEndedReason(null);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isInitializing,
      sessionEndedReason,
      login,
      refresh,
      logout,
    }),
    [user, isInitializing, sessionEndedReason, login, refresh, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
