import { AUTH } from '@/config/auth';

import {
  AuthError,
  isAuthError,
  type AuthService,
  type AuthSession,
  type AuthTokens,
  type AuthUser,
  type ProfileChanges,
  type RegisterDetails,
} from './types';

/** Where the session is kept between launches: the Keychain / Keystore, never MMKV. */
export interface SessionStorage {
  load(): Promise<AuthSession | null>;
  save(session: AuthSession): Promise<void>;
  clear(): Promise<void>;
}

export type SessionState =
  | { status: 'loading'; user: null }
  | { status: 'signedOut'; user: null }
  | { status: 'signedIn'; user: AuthUser };

/** Why the session ended: the user asked, the server rejected the tokens, or the account is gone. */
export type SignOutReason = 'logout' | 'expired' | 'deleted';

export interface SessionManagerOptions {
  service: AuthService;
  storage: SessionStorage;
  now?: () => number;
  /** Called after the session is gone from the device (clear user data here) */
  onSignedOut?: (reason: SignOutReason) => void | Promise<void>;
  /** Called after a login is stored (merge device data into the account here) */
  onSignedIn?: (user: AuthUser, isNewUser: boolean) => void | Promise<void>;
}

/**
 * The signed-in state machine: loading → signedOut ⇄ signedIn.
 *
 * It owns the tokens: they are stored only through `storage` (expo-secure-store), refreshed
 * shortly before they expire and once more if the server answers "unauthorized", and removed on
 * logout, on a rejected refresh and on account deletion. Callers never see a token except through
 * `withAuth`.
 */
export class AuthSessionManager {
  private session: AuthSession | null = null;
  private current: SessionState = { status: 'loading', user: null };
  private readonly listeners = new Set<(state: SessionState) => void>();
  private refreshing: Promise<AuthTokens> | null = null;
  private readonly service: AuthService;
  private readonly storage: SessionStorage;
  private readonly now: () => number;
  private readonly onSignedOut?: SessionManagerOptions['onSignedOut'];
  private readonly onSignedIn?: SessionManagerOptions['onSignedIn'];

  constructor({
    service,
    storage,
    now = Date.now,
    onSignedOut,
    onSignedIn,
  }: SessionManagerOptions) {
    this.service = service;
    this.storage = storage;
    this.now = now;
    this.onSignedOut = onSignedOut;
    this.onSignedIn = onSignedIn;
  }

  get state(): SessionState {
    return this.current;
  }

  get serviceKind(): AuthService['kind'] {
    return this.service.kind;
  }

  subscribe(listener: (state: SessionState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private setState(next: SessionState) {
    this.current = next;
    this.listeners.forEach((listener) => listener(next));
  }

  /** At start-up: read the stored session. No network; tokens are refreshed when first used. */
  async restore(): Promise<SessionState> {
    try {
      this.session = await this.storage.load();
    } catch {
      this.session = null;
    }
    this.setState(
      this.session
        ? { status: 'signedIn', user: this.session.user }
        : { status: 'signedOut', user: null },
    );
    return this.current;
  }

  sendOtp(phone: string): Promise<void> {
    return this.service.sendOtp(phone);
  }

  /** Verifies the login code, stores the session and signs in. */
  async signIn(phone: string, code: string): Promise<{ user: AuthUser; isNewUser: boolean }> {
    return this.start(await this.service.verifyOtp(phone, code));
  }

  /** Verifies the code, creates the owner / broker account and signs in. */
  async register(
    phone: string,
    code: string,
    details: RegisterDetails,
  ): Promise<{ user: AuthUser; isNewUser: boolean }> {
    return this.start(await this.service.register(phone, code, details));
  }

  private async start({
    isNewUser,
    ...session
  }: AuthSession & { isNewUser: boolean }): Promise<{ user: AuthUser; isNewUser: boolean }> {
    this.session = session;
    await this.storage.save(session);
    this.setState({ status: 'signedIn', user: session.user });
    await this.onSignedIn?.(session.user, isNewUser);
    return { user: session.user, isNewUser };
  }

  private async endSession(reason: SignOutReason) {
    this.session = null;
    this.refreshing = null;
    await this.storage.clear();
    this.setState({ status: 'signedOut', user: null });
    await this.onSignedOut?.(reason);
  }

  /** One refresh at a time, shared by every caller that needs it. */
  private refresh(): Promise<AuthTokens> {
    const session = this.session;
    if (!session) {
      return Promise.reject(new AuthError('unauthorized', 'Please sign in to continue.'));
    }
    this.refreshing ??= (async () => {
      try {
        const tokens = await this.service.refresh(session.tokens.refreshToken);
        // Signed out (or in as someone else) while the request was in flight: drop the result
        if (this.session !== session) {
          throw new AuthError('unauthorized', 'Please sign in to continue.');
        }
        this.session = { user: session.user, tokens };
        await this.storage.save(this.session);
        return tokens;
      } catch (error) {
        // Only a rejected token ends the session; a network error keeps it for the next try
        if (isAuthError(error) && error.kind === 'unauthorized' && this.session === session) {
          await this.endSession('expired');
        }
        throw error;
      } finally {
        this.refreshing = null;
      }
    })();
    return this.refreshing;
  }

  /**
   * Runs an authenticated call with a valid access token: refreshes first when the token is
   * about to expire, and refreshes and retries once if the server answers "unauthorized".
   */
  async withAuth<T>(call: (accessToken: string) => Promise<T>): Promise<T> {
    if (!this.session) throw new AuthError('unauthorized', 'Please sign in to continue.');
    let tokens = this.session.tokens;
    if (tokens.accessExpiresAt - this.now() <= AUTH.refreshSkewSeconds * 1000) {
      tokens = await this.refresh();
    }
    try {
      return await call(tokens.accessToken);
    } catch (error) {
      if (!isAuthError(error) || error.kind !== 'unauthorized') throw error;
      const fresh = await this.refresh();
      return call(fresh.accessToken);
    }
  }

  /** Re-reads the profile from the account (e.g. after it changed on another device). */
  async reloadProfile(): Promise<AuthUser> {
    const user = await this.withAuth((token) => this.service.getProfile(token));
    await this.setUser(user);
    return user;
  }

  async updateProfile(changes: ProfileChanges): Promise<AuthUser> {
    const user = await this.withAuth((token) => this.service.updateProfile(token, changes));
    await this.setUser(user);
    return user;
  }

  private async setUser(fresh: AuthUser) {
    if (!this.session) return;
    // users/me has no owner / broker persona: keep the one the sign-in gave
    const user = { ...fresh, userType: fresh.userType ?? this.session.user.userType ?? null };
    this.session = { user, tokens: this.session.tokens };
    await this.storage.save(this.session);
    this.setState({ status: 'signedIn', user });
  }

  /** Signs out on this device even if the server can't be told (offline). */
  async signOut(): Promise<void> {
    const refreshToken = this.session?.tokens.refreshToken;
    if (refreshToken) {
      try {
        await this.service.logout(refreshToken);
      } catch {
        // The tokens are removed from the device regardless
      }
    }
    await this.endSession('logout');
  }

  /** Deletes the account (confirmed by a fresh OTP), then removes everything from the device. */
  async deleteAccount(code: string): Promise<void> {
    await this.withAuth((token) => this.service.deleteAccount(token, code));
    await this.endSession('deleted');
  }
}
