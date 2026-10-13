import * as SecureStore from 'expo-secure-store';

import type { AuthSession, SessionStorage } from '@/api/auth';

// The session (tokens and the signed-in user's profile) lives in the Keychain (iOS) / Keystore
// (Android) — never in MMKV or AsyncStorage.
const SESSION_KEY = 'mpf.session';
/** The key Sprint 0 reserved for a bare access token; removed whenever the session is cleared. */
const LEGACY_ACCESS_TOKEN_KEY = 'mpf.accessToken';

function parse(raw: string | null): AuthSession | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<AuthSession>;
    return value.user?.phone && value.tokens?.accessToken && value.tokens.refreshToken
      ? (value as AuthSession)
      : null;
  } catch {
    return null;
  }
}

/** The only place tokens are written. Used by the session manager (src/api/auth/session.ts). */
export const secureSessionStorage: SessionStorage = {
  load: async () => parse(await SecureStore.getItemAsync(SESSION_KEY)),
  save: (session) => SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session)),
  clear: async () => {
    await SecureStore.deleteItemAsync(SESSION_KEY);
    await SecureStore.deleteItemAsync(LEGACY_ACCESS_TOKEN_KEY);
  },
};

export const authToken = {
  /** The stored access token, if signed in (may be expired: use the session manager to call). */
  get: async () => (await secureSessionStorage.load())?.tokens.accessToken ?? null,
};
