import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import { QueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';

import { queryCacheStorage } from '@/lib/storage';

import { isApiError } from './errors';

const DAY = 24 * 60 * 60_000;

/** How long a persisted cache is trusted for offline use. */
export const PERSIST_MAX_AGE = DAY;

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * 60_000,
        // Must be >= PERSIST_MAX_AGE, or persisted data is garbage-collected first.
        gcTime: PERSIST_MAX_AGE,
        // The HTTP client already retries transient failures with backoff; retrying an
        // ApiError again here would multiply attempts. Unknown errors get one retry.
        retry: (failureCount, error) => !isApiError(error) && failureCount < 1,
      },
    },
  });
}

export const queryPersister = createSyncStoragePersister({
  key: 'mpf.query-cache',
  storage: {
    getItem: (key) => queryCacheStorage.getString(key) ?? null,
    setItem: (key, value) => queryCacheStorage.set(key, value),
    removeItem: (key) => {
      queryCacheStorage.remove(key);
    },
  },
  throttleTime: 2_000,
});

/** Persisted cache is dropped when the app version changes (shapes may have changed). */
export const PERSIST_BUSTER = Constants.expoConfig?.version ?? 'unknown';

/**
 * City detail is ~200 KB of description HTML; not worth keeping on disk.
 * Everything else that succeeded is persisted for offline use.
 */
export function shouldPersistQuery(queryKey: readonly unknown[]): boolean {
  return !(queryKey[0] === 'cities' && queryKey[1] === 'detail');
}
