import { env } from '@/lib/env';

import { FEATURES_BY_ENV } from './features';
import { WEB_ORIGIN } from './web';

/**
 * Accounts: OTP login, profile, delete account, saved-project sync.
 *
 * `service` picks the implementation (src/api/auth): "mock" until the backend provides mobile
 * login endpoints (backend #2); "api" switches to them without UI changes. The website's login
 * runs through its own server with a secret header, so the app cannot reuse it.
 * OTP length, resend cooldown, expiry and attempts are the lead rules (src/config/leads.ts).
 *
 * TODO(backend #2): set service "api" and apiBaseUrl once the app auth endpoints exist.
 */
export type AuthServiceKind = 'mock' | 'api';

/**
 * Owner / broker accounts and Post Property on the real backend (user decision, 4 Dec 2026):
 * staging and production sign in through the website's /api/broker/* routes (real SMS, real
 * accounts) and post to {apiUrl}user/property-listings (real listings the admin team reviews).
 * Development stays on the mock. The write guard allows exactly those URLs, only while "api".
 */
export const OWNER_ACCOUNTS_BY_ENV: Record<typeof env.appEnv, AuthServiceKind> = {
  development: 'mock',
  staging: 'api',
  production: 'api',
};
const OWNER_SERVICE = OWNER_ACCOUNTS_BY_ENV[env.appEnv];

export const AUTH = {
  service: OWNER_SERVICE,
  /** The API the signed-in calls go to (users/me, user/property-listings) */
  apiBaseUrl: env.apiUrl,
  /** The website origin serving the owner / broker sign-in (/api/broker/*) */
  webOrigin: WEB_ORIGIN,
  /**
   * Saved projects on the account (src/api/saved): "local" keeps them on the phone only, "mock"
   * syncs with the mock account, "api" with the backend (#5).
   */
  // The backend has no saved-projects endpoints yet (#5): with real accounts they stay on the phone
  savedSync: (OWNER_SERVICE === 'mock' && FEATURES_BY_ENV[env.releaseScope ?? env.appEnv].accounts
    ? 'mock'
    : 'local') as 'local' | 'mock' | 'api',
  /** Post Property submissions (src/api/listings): the mock until the backend has an app endpoint */
  listings: OWNER_SERVICE as 'mock' | 'api',
  /** Refresh the access token this long before it expires */
  refreshSkewSeconds: 30,
  /** Mock only: lifetimes of the tokens it issues */
  mockAccessTtlSeconds: 15 * 60,
  mockRefreshTtlSeconds: 30 * 24 * 60 * 60,
  /**
   * Skip the lead OTP for a signed-in user whose verified number is the one on the form.
   * Off until the backend contract says a login session may stand in for the lead OTP (#3).
   */
  leadOtpSkipWhenSignedIn: false,
  /**
   * Logout clears saved projects and every other user-specific item from the phone (client
   * decision, 12 Oct 2026); they come back from the account at the next login.
   */
  clearUserDataOnLogout: true,
} as const;
