import { AuthError } from '../auth/types';
import { assertWriteAllowed } from '../write-guard';
import type { SavedItem, SavedService } from './types';

/**
 * Expected backend contract for saved projects (backend item #5), all with
 * `Authorization: Bearer {accessToken}`:
 *
 *   POST {apiBaseUrl}user/saved-projects/merge   { items: SavedItem[] }  → 200 { items: SavedItem[] }
 *   PUT  {apiBaseUrl}user/saved-projects         { items: SavedItem[] }  → 204
 *
 * `merge` is the union by project slug (the newer `savedAt` wins) and is what a login calls;
 * `PUT` replaces the list after a change on the phone. Storing only the slug and `savedAt` on
 * the server is enough if the response fills in name, image, locality and price.
 *
 * Until those exist this stub refuses every call, and writes go through assertWriteAllowed.
 */
export class ApiSavedService implements SavedService {
  readonly kind = 'api' as const;

  constructor(private readonly apiBaseUrl: string) {}

  private refuse<T>(method: string, path: string): Promise<T> {
    return Promise.resolve().then(() => {
      assertWriteAllowed(method, `${this.apiBaseUrl}${path}`);
      throw new AuthError('not-configured', 'Saved-project sync is not available yet.');
    });
  }

  merge(_accessToken: string, _local: SavedItem[]): Promise<SavedItem[]> {
    return this.refuse('POST', 'user/saved-projects/merge');
  }

  replace(_accessToken: string, _items: SavedItem[]): Promise<void> {
    return this.refuse('PUT', 'user/saved-projects');
  }
}
