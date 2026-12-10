import { AUTH, type AuthServiceKind } from '@/config/auth';
import { env } from '@/lib/env';
import { appStorage } from '@/lib/storage';

import { MockBackend } from '../mock-backend';
import { ApiAuthService } from './api';
import { MockAuthService } from './mock';
import type { AuthService } from './types';

export * from './types';
export { MockAuthService } from './mock';
export { ApiAuthService } from './api';
export {
  AuthSessionManager,
  type SessionState,
  type SessionStorage,
  type SignOutReason,
} from './session';

let backend: MockBackend | null = null;

/** The device-local pretend server shared by the mock services (auth, saved projects, listings). */
export function mockBackend(): MockBackend {
  backend ??= new MockBackend(appStorage);
  return backend;
}

/** The service for a configuration (src/config/auth.ts), chosen by config, not code edits. */
export function createAuthService(
  config: { service: AuthServiceKind; apiBaseUrl: string; webOrigin: string } = AUTH,
  appEnv: 'development' | 'staging' | 'production' = env.appEnv,
): AuthService {
  return config.service === 'api'
    ? new ApiAuthService(config.apiBaseUrl, config.webOrigin)
    : new MockAuthService({ appEnv, backend: mockBackend() });
}
