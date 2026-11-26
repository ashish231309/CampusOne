export const appConfig = {
  name: 'CampusOne',
  tagline: 'Smart College Campus ERP',
  year: new Date().getFullYear(),

  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, ''),
  apiTimeoutMs: Number(import.meta.env.VITE_API_TIMEOUT_MS) || 15000,
};
