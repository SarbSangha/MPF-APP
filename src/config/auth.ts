import { env } from '@/lib/env';

import { FEATURES_BY_ENV } from './features';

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

export const AUTH = {
  service: 'mock' as AuthServiceKind,
  /** Base URL of the backend's app auth endpoints; empty = not configured */
  apiBaseUrl: '',
  /**
   * Saved projects on the account (src/api/saved): "local" keeps them on the phone only, "mock"
   * syncs with the mock account, "api" with the backend (#5).
   */
  savedSync: (FEATURES_BY_ENV[env.releaseScope ?? env.appEnv].accounts ? 'mock' : 'local') as
    'local' | 'mock' | 'api',
  /** Post Property submissions (src/api/listings): the mock until the backend has an app endpoint */
  listings: 'mock' as 'mock' | 'api',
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
