import type { LeadErrorKind } from '../leads/types';

/** Who posts on the website's portal ("I am posting as a…") */
export type PortalPersona = 'OWNER' | 'BROKER';

export interface AuthUser {
  id: string;
  /** 10 digits, verified by OTP */
  phone: string;
  name: string;
  email: string;
  /** Owner or broker, when the account says (the website's portal persona) */
  userType?: PortalPersona | null;
}

/** What a new owner / broker account needs besides the number and code (the website's step 2) */
export interface RegisterDetails {
  fullName: string;
  email: string;
  userType: PortalPersona;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  /** Epoch ms after which the access token is rejected */
  accessExpiresAt: number;
}

export interface AuthSession {
  user: AuthUser;
  tokens: AuthTokens;
}

/**
 * The lead OTP errors, plus "unauthorized" (the token was rejected: expired, revoked, deleted)
 * and "account-not-found" (login with a number that has no account: create one instead).
 */
export type AuthErrorKind = LeadErrorKind | 'unauthorized' | 'account-not-found';

export class AuthError extends Error {
  readonly kind: AuthErrorKind;
  /** For resend-too-soon */
  readonly retryAfterSeconds?: number;
  constructor(kind: AuthErrorKind, message: string, retryAfterSeconds?: number) {
    super(message);
    this.name = 'AuthError';
    this.kind = kind;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export const isAuthError = (error: unknown): error is AuthError => error instanceof AuthError;

export interface ProfileChanges {
  name: string;
  email: string;
}

/**
 * Phone + OTP accounts. The UI only talks to this (through the session manager), so the real
 * backend (ApiAuthService) replaces the mock without UI changes.
 */
export interface AuthService {
  readonly kind: 'mock' | 'api';
  /** Sends a login code. The same code flow confirms account deletion. */
  sendOtp(phone: string): Promise<void>;
  /** Verifies the code and signs in to an existing account ("account-not-found" otherwise). */
  verifyOtp(phone: string, code: string): Promise<AuthSession & { isNewUser: boolean }>;
  /** Verifies the code and creates the account (the website's owner / broker sign-up). */
  register(
    phone: string,
    code: string,
    details: RegisterDetails,
  ): Promise<AuthSession & { isNewUser: boolean }>;
  /** A new access token (and a rotated refresh token). "unauthorized" = sign in again. */
  refresh(refreshToken: string): Promise<AuthTokens>;
  getProfile(accessToken: string): Promise<AuthUser>;
  updateProfile(accessToken: string, changes: ProfileChanges): Promise<AuthUser>;
  /** Revokes the refresh token. */
  logout(refreshToken: string): Promise<void>;
  /** Permanently deletes the account and its data; `code` is a fresh OTP for its number. */
  deleteAccount(accessToken: string, code: string): Promise<void>;
}
