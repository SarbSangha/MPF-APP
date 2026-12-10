import { env } from '@/lib/env';

/**
 * What each build variant offers (release scope B, 14 Oct 2026: v1.0 is "browse + enquire").
 *
 * Production v1.0 leaves out what still runs on mock services, because production builds refuse
 * mocks and the stores reject features that don't work:
 * - (accounts and postProperty: on since 4 Dec 2026, owner / broker sign-in and listings run on
 *   the real backend, see OWNER_ACCOUNTS_BY_ENV in src/config/auth.ts)
 * - push: notifications, the bell, permission prompts (Firebase + backend #32)
 * Saved projects stay on the phone (AUTH.savedSync "local"). Development and staging keep
 * everything so it can still be tested. Turn a feature on here when its backend exists.
 */
export interface Features {
  accounts: boolean;
  postProperty: boolean;
  push: boolean;
}

export const FEATURES_BY_ENV: Record<typeof env.appEnv, Features> = {
  development: { accounts: true, postProperty: true, push: true },
  staging: { accounts: true, postProperty: true, push: true },
  // Owner / broker accounts and Post Property are on the real backend (user decision, 4 Dec 2026)
  production: { accounts: true, postProperty: true, push: false },
};

/**
 * This build's features. A store-preview build (eas.json) is the staging app showing the
 * production scope (EXPO_PUBLIC_RELEASE_SCOPE=production), for store screenshots without
 * creating production signing keys.
 */
export const FEATURES: Features = { ...FEATURES_BY_ENV[env.releaseScope ?? env.appEnv] };
