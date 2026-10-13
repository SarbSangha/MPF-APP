import { AuthError } from '../auth/types';
import type { MockAuthService } from '../auth/mock';
import type { MockBackend } from '../mock-backend';
import { mergeSaved, type SavedItem, type SavedService } from './types';

const DATA_KEY = 'saved';

/**
 * Saved projects on the mock account (MockBackend, on the device). Development and staging only:
 * production builds refuse, like every mock service. Nothing leaves the phone.
 */
export class MockSavedService implements SavedService {
  readonly kind = 'mock' as const;

  constructor(
    private readonly options: {
      appEnv: 'development' | 'staging' | 'production';
      backend: MockBackend;
      /** Validates access tokens the way the mock auth service does */
      auth: Pick<MockAuthService, 'accountFor'>;
    },
  ) {}

  private phoneFor(accessToken: string): string {
    if (this.options.appEnv === 'production') {
      throw new AuthError('not-configured', 'Saved-project sync is not available yet.');
    }
    return this.options.auth.accountFor(accessToken).phone;
  }

  private read(phone: string): SavedItem[] {
    const stored = this.options.backend.account(phone)?.data[DATA_KEY];
    return Array.isArray(stored) ? (stored as SavedItem[]) : [];
  }

  merge(accessToken: string, local: SavedItem[]): Promise<SavedItem[]> {
    return Promise.resolve().then(() => {
      const phone = this.phoneFor(accessToken);
      const merged = mergeSaved(this.read(phone), local);
      this.options.backend.update(phone, (account) => {
        account.data[DATA_KEY] = merged;
      });
      return merged;
    });
  }

  replace(accessToken: string, items: SavedItem[]): Promise<void> {
    return Promise.resolve().then(() => {
      const phone = this.phoneFor(accessToken);
      this.options.backend.update(phone, (account) => {
        account.data[DATA_KEY] = items;
      });
    });
  }
}
