import * as SecureStore from 'expo-secure-store';

import type { AuthSession } from '@/api/auth';
import { appStorage, queryCacheStorage } from '@/lib/storage';

import { authToken, secureSessionStorage } from '../auth-token';

jest.mock('expo-secure-store', () => {
  const items = new Map<string, string>();
  return {
    getItemAsync: jest.fn((key: string) => Promise.resolve(items.get(key) ?? null)),
    setItemAsync: jest.fn((key: string, value: string) => {
      items.set(key, value);
      return Promise.resolve();
    }),
    deleteItemAsync: jest.fn((key: string) => {
      items.delete(key);
      return Promise.resolve();
    }),
  };
});

const session: AuthSession = {
  user: { id: 'u1', phone: '9811022233', name: 'Asha Rao', email: '' },
  tokens: { accessToken: 'access-token-1', refreshToken: 'refresh-token-1', accessExpiresAt: 5 },
};

describe('session storage', () => {
  it('keeps the session in secure storage and nowhere else', async () => {
    await secureSessionStorage.save(session);
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('mpf.session', JSON.stringify(session));
    expect(await secureSessionStorage.load()).toEqual(session);
    expect(await authToken.get()).toBe('access-token-1');
    // Tokens never reach MMKV (app preferences or the query cache)
    for (const storage of [appStorage, queryCacheStorage]) {
      for (const key of storage.getAllKeys()) {
        expect(storage.getString(key) ?? '').not.toContain('token-1');
      }
    }
  });

  it('clear removes it (and the key reserved before Sprint 4)', async () => {
    await secureSessionStorage.save(session);
    await secureSessionStorage.clear();
    expect(await secureSessionStorage.load()).toBeNull();
    expect(await authToken.get()).toBeNull();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('mpf.session');
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('mpf.accessToken');
  });

  it('ignores a corrupt or incomplete stored value', async () => {
    await SecureStore.setItemAsync('mpf.session', '{not json');
    expect(await secureSessionStorage.load()).toBeNull();
    await SecureStore.setItemAsync('mpf.session', JSON.stringify({ user: session.user }));
    expect(await secureSessionStorage.load()).toBeNull();
  });
});
