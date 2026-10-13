import { PUSH, type PushServiceKind } from '@/config/push';
import { env } from '@/lib/env';
import { logger } from '@/lib/logger';
import { appStorage } from '@/lib/storage';

import { AuthError } from '../auth/types';
import type { KeyValueStorage } from '../mock-backend';
import { assertWriteAllowed } from '../write-guard';

/** What the backend needs to send this device the notifications its user wants. */
export interface PushRegistration {
  /** Expo push token */
  token: string;
  platform: 'android' | 'ios';
  /** The signed-in account, or null for a guest */
  userId: string | null;
  /** The notification kinds turned on in Settings */
  topics: string[];
}

/**
 * Registers the device's push token with the backend. The UI only talks to this (through
 * src/stores/push-sync.ts), so the real backend replaces the mock without UI changes.
 */
export interface PushRegistrationService {
  readonly kind: 'mock' | 'api';
  /** Creates or replaces the registration for this token (idempotent). */
  register(registration: PushRegistration): Promise<void>;
  /** Removes the token: logout on a shared phone, account deletion. */
  unregister(token: string): Promise<void>;
}

const STORAGE_KEY = 'mpf.mock-push';

/**
 * Stand-in for the token endpoint (backend #32). Registrations are kept on the device and
 * nothing is sent anywhere. Development and staging only; production builds refuse.
 */
export class MockPushRegistrationService implements PushRegistrationService {
  readonly kind = 'mock' as const;

  constructor(
    private readonly options: {
      appEnv: 'development' | 'staging' | 'production';
      storage: KeyValueStorage;
    },
  ) {}

  private guard() {
    if (this.options.appEnv === 'production') {
      throw new AuthError('not-configured', 'Notifications are not available yet.');
    }
  }

  /** Every registration the mock holds, by token. */
  registrations(): Record<string, PushRegistration> {
    try {
      const raw = this.options.storage.getString(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<string, PushRegistration>) : {};
    } catch {
      return {};
    }
  }

  register(registration: PushRegistration): Promise<void> {
    return Promise.resolve().then(() => {
      this.guard();
      const all = this.registrations();
      all[registration.token] = registration;
      this.options.storage.set(STORAGE_KEY, JSON.stringify(all));
      logger.debug('[push:mock] registered (not sent anywhere)', {
        userId: registration.userId,
        topics: registration.topics,
      });
    });
  }

  unregister(token: string): Promise<void> {
    return Promise.resolve().then(() => {
      this.guard();
      const { [token]: _removed, ...rest } = this.registrations();
      this.options.storage.set(STORAGE_KEY, JSON.stringify(rest));
    });
  }
}

/**
 * Expected backend contract (backend item #32):
 *
 *   PUT    {apiBaseUrl}devices/{token}   { platform, userId, topics }   → 204   (idempotent)
 *   DELETE {apiBaseUrl}devices/{token}                                  → 204
 *
 * `userId` is set when signed in (Authorization: Bearer then proves it) and null for guests.
 * The backend sends through the Expo push service with `data: { url, topic }`
 * (src/lib/push-link.ts) and the Android `channelId` equal to the topic.
 *
 * Until those exist this stub refuses every call, and writes go through assertWriteAllowed.
 */
export class ApiPushRegistrationService implements PushRegistrationService {
  readonly kind = 'api' as const;

  constructor(private readonly apiBaseUrl: string) {}

  private refuse(method: string, token: string): Promise<void> {
    return Promise.resolve().then(() => {
      assertWriteAllowed(method, `${this.apiBaseUrl}devices/${token}`);
      throw new AuthError('not-configured', 'Notifications are not available yet.');
    });
  }

  register(registration: PushRegistration): Promise<void> {
    return this.refuse('PUT', registration.token);
  }

  unregister(token: string): Promise<void> {
    return this.refuse('DELETE', token);
  }
}

/** The service for a configuration (src/config/push.ts), chosen by config, not code edits. */
export function createPushRegistrationService(
  config: { service: PushServiceKind; apiBaseUrl: string } = PUSH,
  appEnv: 'development' | 'staging' | 'production' = env.appEnv,
): PushRegistrationService {
  return config.service === 'api'
    ? new ApiPushRegistrationService(config.apiBaseUrl)
    : new MockPushRegistrationService({ appEnv, storage: appStorage });
}
