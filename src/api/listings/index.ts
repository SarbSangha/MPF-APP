import { AUTH } from '@/config/auth';
import { env } from '@/lib/env';

import { mockBackend } from '../auth';
import { MockAuthService } from '../auth/mock';
import { ApiListingService } from './api';
import { MockListingService } from './mock';
import type { ListingService } from './types';

export * from './types';
export { ApiListingService } from './api';
export { MockListingService, type MockListingOutcome } from './mock';

/** The service for a configuration (AUTH.listings in src/config/auth.ts). */
export function createListingService(
  config: { listings: 'mock' | 'api'; apiBaseUrl: string } = AUTH,
  appEnv: 'development' | 'staging' | 'production' = env.appEnv,
): ListingService {
  if (config.listings === 'api') return new ApiListingService(config.apiBaseUrl);
  const backend = mockBackend();
  return new MockListingService({
    appEnv,
    backend,
    auth: new MockAuthService({ appEnv, backend, sleep: () => Promise.resolve() }),
  });
}

let instance: ListingService | null = null;

/** The app's listing service. */
export function listingService(): ListingService {
  instance ??= createListingService();
  return instance;
}

/** Tests: use a specific service. */
export function setListingService(service: ListingService | null) {
  instance = service;
}
