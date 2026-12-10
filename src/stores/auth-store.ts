import { create } from 'zustand';

import {
  AuthSessionManager,
  createAuthService,
  type AuthService,
  type AuthUser,
  type SessionState,
  type SessionStorage,
} from '@/api/auth';
import { AUTH } from '@/config/auth';
import { secureSessionStorage } from '@/lib/auth-token';

import { unregisterFromPush } from './push-sync';
import { mergeSavedAtLogin, startSavedSync } from './saved-sync';
import { clearUserData } from './user-data';
import { useVerifiedPhoneStore } from './verified-phone-store';

interface AuthState {
  status: SessionState['status'];
  user: AuthUser | null;
}

/**
 * Who is signed in, for the UI. Not persisted here: the session lives in secure storage and is
 * read at start-up (restoreSession). Everything that changes it goes through the session manager.
 */
export const useAuthStore = create<AuthState>()(() => ({ status: 'loading', user: null }));

let manager: AuthSessionManager | null = null;

function createManager(service: AuthService, storage: SessionStorage) {
  const created: AuthSessionManager = new AuthSessionManager({
    service,
    storage,
    // Guest saves join the account's; the account's list becomes the phone's
    onSignedIn: () => mergeSavedAtLogin(created),
    onSignedOut: (reason) => {
      // Logged out means logged out everywhere: Call / WhatsApp ask for the number again
      useVerifiedPhoneStore.getState().forget();
      // The next person on this phone must not get this account's notifications
      void unregisterFromPush();
      // Deleting the account always clears the phone; logout follows the setting
      if (reason === 'deleted' || AUTH.clearUserDataOnLogout) clearUserData();
    },
  });
  created.subscribe((state) => {
    useAuthStore.setState({ status: state.status, user: state.user });
    // Signed in (Profile → Login, welcome screen, or a session restored at start): the account's
    // number is the verified one, so Call / WhatsApp don't ask for it again
    const verified = useVerifiedPhoneStore.getState();
    if (state.status === 'signedIn' && state.user && verified.phone !== state.user.phone) {
      verified.setVerified(state.user.phone);
    }
  });
  startSavedSync(created);
  return created;
}

/** The app's session manager (one instance: it owns the tokens and the refresh in flight). */
export function authSession(): AuthSessionManager {
  manager ??= createManager(createAuthService(), secureSessionStorage);
  return manager;
}

/** Read the stored session at start-up. Safe to call more than once. */
export function restoreSession() {
  return authSession().restore();
}

/** Tests: a manager on a specific service and storage (null restores the default). */
export function setAuthSession(
  options: { service: AuthService; storage: SessionStorage } | null,
): AuthSessionManager | null {
  manager = options ? createManager(options.service, options.storage) : null;
  useAuthStore.setState({ status: 'loading', user: null });
  return manager;
}

export const useIsSignedIn = () => useAuthStore((state) => state.status === 'signedIn');
