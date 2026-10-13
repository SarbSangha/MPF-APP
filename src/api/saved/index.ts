import { AUTH } from '@/config/auth';
import { env } from '@/lib/env';

import { mockBackend } from '../auth';
import { MockAuthService } from '../auth/mock';
import { ApiSavedService } from './api';
import { LocalSavedService } from './local';
import { MockSavedService } from './mock';
import type { SavedService } from './types';

export * from './types';
export { ApiSavedService } from './api';
export { LocalSavedService } from './local';
export { MockSavedService } from './mock';

export type SavedServiceKind = 'local' | 'mock' | 'api';

/** The service for a configuration (AUTH.savedSync in src/config/auth.ts). */
export function createSavedService(
  config: { savedSync: SavedServiceKind; apiBaseUrl: string } = AUTH,
  appEnv: 'development' | 'staging' | 'production' = env.appEnv,
): SavedService {
  if (config.savedSync === 'api') return new ApiSavedService(config.apiBaseUrl);
  if (config.savedSync === 'mock') {
    const backend = mockBackend();
    return new MockSavedService({
      appEnv,
      backend,
      auth: new MockAuthService({ appEnv, backend, sleep: () => Promise.resolve() }),
    });
  }
  return new LocalSavedService();
}
