import { ApiError } from '../errors';
import {
  createQueryClient,
  PERSIST_MAX_AGE,
  queryPersister,
  shouldPersistQuery,
} from '../query-client';
import { queryKeys } from '../query-keys';

describe('query client', () => {
  it('keeps data at least as long as the persisted cache', () => {
    const client = createQueryClient();
    expect(client.getDefaultOptions().queries?.gcTime).toBeGreaterThanOrEqual(PERSIST_MAX_AGE);
  });

  it('leaves retries of API errors to the HTTP client', () => {
    const retry = createQueryClient().getDefaultOptions().queries?.retry as (
      count: number,
      error: unknown,
    ) => boolean;
    expect(retry(0, new ApiError({ kind: 'network', path: 'p', message: 'offline' }))).toBe(false);
    expect(retry(0, new Error('unknown'))).toBe(true);
    expect(retry(1, new Error('unknown'))).toBe(false);
  });

  it('does not persist heavy city pages', () => {
    expect(shouldPersistQuery(queryKeys.cities.detail('noida'))).toBe(false);
    expect(shouldPersistQuery(queryKeys.projects.detail('ace-hanei'))).toBe(true);
  });

  it('round-trips the cache through MMKV storage', async () => {
    const client = {
      timestamp: Date.now(),
      buster: 'test',
      clientState: { queries: [], mutations: [] },
    };
    await queryPersister.persistClient(client);
    await new Promise((resolve) => setTimeout(resolve, 2_100)); // persister throttle
    // The sync persister may return the value directly rather than a promise.
    expect(await Promise.resolve(queryPersister.restoreClient())).toEqual(client);
  });
});
