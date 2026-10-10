import * as SecureStore from 'expo-secure-store';

// Tokens live in the Keychain (iOS) / Keystore (Android) — never in MMKV or AsyncStorage.
const ACCESS_TOKEN_KEY = 'mpf.accessToken';

export const authToken = {
  get: () => SecureStore.getItemAsync(ACCESS_TOKEN_KEY),
  set: (token: string) => SecureStore.setItemAsync(ACCESS_TOKEN_KEY, token),
  clear: () => SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
};
