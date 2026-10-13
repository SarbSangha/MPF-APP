import type { LeadErrorKind } from '../leads/types';

export interface AuthUser {
  id: string;
  /** 10 digits, verified by OTP */
  phone: string;
  name: string;
  email: string;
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

/** The lead OTP errors, plus "unauthorized": the token was rejected (expired, revoked, deleted). */
export type AuthErrorKind = LeadErrorKind | 'unauthorized';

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
  /** Verifies the code and signs in, creating the account on first login. */
  verifyOtp(phone: string, code: string): Promise<AuthSession & { isNewUser: boolean }>;
  /** A new access token (and a rotated refresh token). "unauthorized" = sign in again. */
  refresh(refreshToken: string): Promise<AuthTokens>;
  getProfile(accessToken: string): Promise<AuthUser>;
  updateProfile(accessToken: string, changes: ProfileChanges): Promise<AuthUser>;
  /** Revokes the refresh token. */
  logout(refreshToken: string): Promise<void>;
  /** Permanently deletes the account and its data; `code` is a fresh OTP for its number. */
  deleteAccount(accessToken: string, code: string): Promise<void>;
}
