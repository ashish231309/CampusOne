import { useCallback, useEffect, useMemo, useState } from 'react';

import { AuthContext } from './authContext.js';
import { authService } from '../services/authService.js';
import { authToken, onTokenRefreshed, onUnauthorized } from '../services/apiClient.js';
import { getDashboardPathForRole, getTimetablePathForRole } from '../routes/paths.js';
import { decodeJwtPayload } from '../utils/jwt.js';

/**
 * Shared authentication context.
 *
 * Keeps the short-lived access token in memory, reads role and department_scope
 * claims from the JWT + verified account payload, syncs automatically when the
 * Axios response interceptor rotates tokens, and resolves role dashboard routes.
 */
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [jwtClaims, setJwtClaims] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [sessionEndedReason, setSessionEndedReason] = useState(null);

  const applySession = useCallback((result) => {
    const token = result?.accessToken ?? null;
    authToken.set(token);
    setJwtClaims(decodeJwtPayload(token));
    setUser(result?.user ?? null);
  }, []);

  useEffect(() => {
    const unsubscribeUnauthorized = onUnauthorized(() => {
      setUser(null);
      setJwtClaims(null);
      setSessionEndedReason('expired');
    });

    const unsubscribeRefreshed = onTokenRefreshed((sessionData) => {
      if (sessionData) {
        applySession(sessionData);
      }
    });

    return () => {
      unsubscribeUnauthorized();
      unsubscribeRefreshed();
    };
  }, [applySession]);

  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      try {
        const result = await authService.refresh();
        if (!active) return;
        applySession(result);
      } catch {
        if (!active) return;
        authToken.clear();
        setJwtClaims(null);
        setUser(null);
      } finally {
        if (active) setIsInitializing(false);
      }
    };

    restoreSession();
    return () => {
      active = false;
    };
  }, [applySession]);

  const login = useCallback(
    async (credentials) => {
      const result = await authService.login(credentials);
      applySession(result);
      setSessionEndedReason(null);
      return result;
    },
    [applySession],
  );

  const refresh = useCallback(async () => {
    const result = await authService.refresh();
    applySession(result);
    return result;
  }, [applySession]);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      authToken.clear();
      setJwtClaims(null);
      setUser(null);
      setSessionEndedReason(null);
    }
  }, []);

  const role = user?.role ?? jwtClaims?.role ?? null;
  const departmentScope = user?.department_scope ?? jwtClaims?.department_scope ?? null;

  const value = useMemo(
    () => ({
      user,
      role,
      departmentScope,
      jwtClaims,
      dashboardPath: getDashboardPathForRole(role),
      timetablePath: getTimetablePathForRole(role),
      isAuthenticated: Boolean(user && role),
      isInitializing,
      sessionEndedReason,
      login,
      refresh,
      logout,
    }),
    [
      user,
      role,
      departmentScope,
      jwtClaims,
      isInitializing,
      sessionEndedReason,
      login,
      refresh,
      logout,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
