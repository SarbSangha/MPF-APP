/**
 * Push notifications.
 *
 * `service` picks where the device token is registered (src/api/push): "mock" until the backend
 * has a token endpoint (backend #32); "api" switches to it without UI changes.
 *
 * Android delivery also needs FCM credentials in the build: `google-services.json` uploaded to
 * EAS as a file environment variable (client question 30), never committed.
 */
export type PushServiceKind = 'mock' | 'api';

export const PUSH = {
  service: 'mock' as PushServiceKind,
  /** Base URL of the backend's device endpoints; empty = not configured */
  apiBaseUrl: '',
} as const;
