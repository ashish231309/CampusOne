import * as SecureStore from 'expo-secure-store';

const ACCESS_TOKEN_KEY = 'campusone_access_token';
const REFRESH_TOKEN_KEY = 'campusone_refresh_token';

const STORE_OPTIONS = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

/**
 * Hardware-backed secure storage wrapper for JWT credentials on Android/iOS.
 * Refresh tokens are never persisted in unencrypted AsyncStorage.
 */
export const tokenStorage = {
  async getAccessToken() {
    return SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
  },

  async getRefreshToken() {
    return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
  },

  async saveTokens({ accessToken, refreshToken }) {
    if (accessToken) {
      await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken, STORE_OPTIONS);
    }
    if (refreshToken) {
      await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken, STORE_OPTIONS);
    }
  },

  async clearTokens() {
    await Promise.all([
      SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
      SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
    ]);
  },
};
