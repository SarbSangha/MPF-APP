import { AUTH } from '@/config/auth';
import { env } from '@/lib/env';

import { mockBackend } from '../auth';
import { MockAuthService } from '../auth/mock';
import { ApiPortalService } from './api';
import { MockPortalService } from './mock';
import type { PortalService } from './types';

export * from './types';
export { ApiPortalService } from './api';
export { MockPortalService } from './mock';

/** The service for a configuration: the owner accounts' backend (AUTH.service) */
export function createPortalService(
  config: { service: 'mock' | 'api'; apiBaseUrl: string } = AUTH,
  appEnv: 'development' | 'staging' | 'production' = env.appEnv,
): PortalService {
  if (config.service === 'api') return new ApiPortalService(config.apiBaseUrl);
  const backend = mockBackend();
  return new MockPortalService({
    appEnv,
    backend,
    auth: new MockAuthService({ appEnv, backend, sleep: () => Promise.resolve() }),
  });
}

let instance: PortalService | null = null;

/** The app's portal service */
export function portalService(): PortalService {
  instance ??= createPortalService();
  return instance;
}

/** Tests: use a specific service */
export function setPortalService(service: PortalService | null) {
  instance = service;
}
