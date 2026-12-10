import { MockPortalService, setPortalService } from '@/api/portal';
import { MockAuthService, type AuthSession, type SessionStorage } from '@/api/auth';
import { MockListingService, setListingService } from '@/api/listings';
import { MockBackend, type KeyValueStorage } from '@/api/mock-backend';
import { MockSavedService } from '@/api/saved';
import { LEADS } from '@/config/leads';
import { setAuthSession } from '@/stores/auth-store';
import { setSavedService } from '@/stores/saved-sync';

export const TEST_PHONE = '9811022233';
export const TEST_CODE = LEADS.mockOtpCode;

/**
 * Tests: the app's session manager on an instant mock service with in-memory storage and a clock
 * the test controls. Call `signIn()` to start signed in.
 */
export function setupTestAuth() {
  const clock = { now: 1_800_000_000_000 };
  const data = new Map<string, string>();
  const kv: KeyValueStorage = {
    getString: (key) => data.get(key),
    set: (key, value) => void data.set(key, value),
    remove: (key) => void data.delete(key),
  };
  const backend = new MockBackend(kv);
  const service = new MockAuthService({
    appEnv: 'development',
    backend,
    now: () => clock.now,
    sleep: () => Promise.resolve(),
  });
  const stored: { session: AuthSession | null } = { session: null };
  const storage: SessionStorage = {
    load: () => Promise.resolve(stored.session),
    save: (session) => {
      stored.session = session;
      return Promise.resolve();
    },
    clear: () => {
      stored.session = null;
      return Promise.resolve();
    },
  };
  // The other mock services share this test's accounts
  const saved = new MockSavedService({ appEnv: 'development', backend, auth: service });
  setSavedService(saved);
  const listings = new MockListingService({
    appEnv: 'development',
    backend,
    auth: service,
    now: () => clock.now,
    sleep: () => Promise.resolve(),
  });
  setListingService(listings);
  const portal = new MockPortalService({
    appEnv: 'development',
    backend,
    auth: service,
    now: () => clock.now,
  });
  setPortalService(portal);
  const manager = setAuthSession({ service, storage })!;

  return {
    clock,
    backend,
    service,
    saved,
    listings,
    portal,
    stored,
    manager,
    /** Signed out, as after start-up with nothing stored */
    restore: () => manager.restore(),
    async signIn(profile?: { name: string; email: string }) {
      await manager.restore();
      await manager.sendOtp(TEST_PHONE);
      await manager.signIn(TEST_PHONE, TEST_CODE);
      if (profile) await manager.updateProfile(profile);
      // Past the resend cooldown, so the next code can be requested straight away
      clock.now += LEADS.otpResendSeconds * 1000;
    },
  };
}
