export const mobileEnv = {
  apiBaseUrl: (process.env.EXPO_PUBLIC_API_BASE_URL || 'http://10.0.2.2:5000/api').replace(
    /\/+$/,
    '',
  ),
};
