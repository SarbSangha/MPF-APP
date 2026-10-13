import type { SavedItem, SavedService } from './types';

/** No account copy: saved projects live only on the phone (guests; the behaviour before login). */
export class LocalSavedService implements SavedService {
  readonly kind = 'local' as const;

  merge(_accessToken: string, local: SavedItem[]): Promise<SavedItem[]> {
    return Promise.resolve(local);
  }

  replace(_accessToken: string, _items: SavedItem[]): Promise<void> {
    return Promise.resolve();
  }
}
