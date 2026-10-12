import * as Sentry from '@sentry/react-native';
import Constants from 'expo-constants';
import type { ComponentType } from 'react';

import { env } from './env';

/**
 * The only file that imports Sentry. Features call `crashReporting.*`, so the SDK can be
 * swapped or upgraded in one place.
 *
 * Off unless EXPO_PUBLIC_SENTRY_DSN is set, and off in development builds by default so
 * local errors don't flood the dashboard.
 *
 * TODO(sprint-5): create the Sentry project, set the DSN per EAS profile, and add the
 * `@sentry/react-native/expo` plugin + Metro config for source-map upload (needs org,
 * project and an auth token as EAS secrets — see app.config.ts).
 */
let enabled = false;

export function initCrashReporting(): boolean {
  if (!env.sentryDsn || env.appEnv === 'development') return false;

  Sentry.init({
    dsn: env.sentryDsn,
    environment: env.appEnv,
    release: `${Constants.expoConfig?.slug ?? 'app'}@${Constants.expoConfig?.version ?? '0'}`,
    // Personal data (phone numbers, names in lead forms) must never be sent.
    sendDefaultPii: false,
    tracesSampleRate: env.appEnv === 'production' ? 0.1 : 1.0,
  });
  enabled = true;
  return true;
}

export const crashReporting = {
  get enabled() {
    return enabled;
  },
  captureException(error: unknown, context?: Record<string, unknown>) {
    if (!enabled) {
      // Until Sentry has a DSN, keep the error visible in logcat / Xcode so it can be diagnosed

      console.error('[crash]', error, context ?? {});
      return;
    }
    Sentry.captureException(error, context ? { extra: context } : undefined);
  },
  /** Opaque user ID only — never phone, name or email. */
  setUserId(id: string | null) {
    if (!enabled) return;
    Sentry.setUser(id ? { id } : null);
  },
  addBreadcrumb(message: string, data?: Record<string, unknown>) {
    if (!enabled) return;
    Sentry.addBreadcrumb({ message, data });
  },
};

/**
 * Wraps the root component so native and JS crashes are reported with context.
 * Call after initCrashReporting(); when reporting is off the component is returned as-is
 * (wrapping without init makes Sentry warn on every launch).
 */
export function wrapRoot<P extends Record<string, unknown>>(component: ComponentType<P>) {
  return enabled ? Sentry.wrap(component) : component;
}
