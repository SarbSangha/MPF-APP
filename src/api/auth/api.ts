import { assertWriteAllowed } from '../write-guard';
import {
  AuthError,
  type AuthService,
  type AuthSession,
  type AuthTokens,
  type AuthUser,
  type ProfileChanges,
} from './types';

/**
 * Expected backend contract for mobile accounts (backend item #2). The website logs in through
 * its own Next.js server, which adds a server-only secret header; an app cannot hold
 * that secret, so it needs public endpoints like these (JSON, HTTPS):
 *
 *   POST   {apiBaseUrl}auth/otp/send      { phone }                     → 204 | 429 { retryAfterSeconds }
 *   POST   {apiBaseUrl}auth/otp/verify    { phone, code }               → 200 { user, accessToken, refreshToken, expiresIn, isNewUser }
 *                                                                        | 400 { error: "invalid" | "expired" | "attempts" }
 *   POST   {apiBaseUrl}auth/refresh       { refreshToken }              → 200 { accessToken, refreshToken, expiresIn } | 401
 *   GET    {apiBaseUrl}users/me           Authorization: Bearer         → 200 { id, phone, name, email }
 *   PATCH  {apiBaseUrl}users/me           { name, email }               → 200 user
 *   POST   {apiBaseUrl}auth/logout        { refreshToken }              → 204
 *   DELETE {apiBaseUrl}users/me           { code } (fresh OTP)          → 204   (store requirement: in-app deletion)
 *
 * Refresh tokens rotate on every refresh; 401 on any call means "refresh, then sign in again".
 *
 * Until those exist this stub refuses every call. Writes also go through assertWriteAllowed, so
 * even a configured stub can't write from a development build or outside its endpoints.
 */
export class ApiAuthService implements AuthService {
  readonly kind = 'api' as const;

  constructor(private readonly apiBaseUrl: string) {}

  private notConfigured(method: string, path: string): never {
    assertWriteAllowed(method, `${this.apiBaseUrl}${path}`);
    throw new AuthError('not-configured', 'Sign-in is not available yet.');
  }

  private refuse<T>(method: string, path: string): Promise<T> {
    return Promise.resolve().then(() => this.notConfigured(method, path));
  }

  sendOtp(_phone: string): Promise<void> {
    return this.refuse('POST', 'auth/otp/send');
  }

  verifyOtp(_phone: string, _code: string): Promise<AuthSession & { isNewUser: boolean }> {
    return this.refuse('POST', 'auth/otp/verify');
  }

  refresh(_refreshToken: string): Promise<AuthTokens> {
    return this.refuse('POST', 'auth/refresh');
  }

  getProfile(_accessToken: string): Promise<AuthUser> {
    return this.refuse('GET', 'users/me');
  }

  updateProfile(_accessToken: string, _changes: ProfileChanges): Promise<AuthUser> {
    return this.refuse('PATCH', 'users/me');
  }

  logout(_refreshToken: string): Promise<void> {
    return this.refuse('POST', 'auth/logout');
  }

  deleteAccount(_accessToken: string, _code: string): Promise<void> {
    return this.refuse('DELETE', 'users/me');
  }
}
