/**
 * Decodes a JWT payload segment without verifying signature (verification is
 * always enforced server-side). Used by the client AuthContext to read role
 * and department_scope claims immediately after authentication.
 */
export const decodeJwtPayload = (token) => {
  if (!token || typeof token !== 'string') return null;
  const segments = token.split('.');
  if (segments.length < 2) return null;

  try {
    const base64 = segments[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json = atob(padded);
    return JSON.parse(json);
  } catch {
    return null;
  }
};
