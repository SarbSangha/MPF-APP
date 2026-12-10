import { AUTH } from '@/config/auth';
import { LEADS } from '@/config/leads';
import { logger } from '@/lib/logger';

import {
  normalizeIndianPhone,
  validateLeadEmail,
  validateLeadName,
  validateLeadPhone,
} from '../domain/lead-validation';
import { MockOtpBook, type MockAccount, type MockBackend } from '../mock-backend';
import {
  AuthError,
  type AuthService,
  type AuthSession,
  type AuthTokens,
  type AuthUser,
  type ProfileChanges,
  type RegisterDetails,
} from './types';

export interface MockAuthServiceOptions {
  appEnv: 'development' | 'staging' | 'production';
  backend: MockBackend;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  latencyMs?: number;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const OTP_MESSAGES = {
  'invalid-code': 'Invalid code. Please try again.',
  'expired-code': 'OTP expired or not sent. Please request a new code.',
  'too-many-attempts': 'Too many incorrect attempts. Please request a new OTP.',
} as const;

const toUser = (account: MockAccount): AuthUser => ({
  id: account.id,
  phone: account.phone,
  name: account.name,
  email: account.email,
  userType: account.userType ?? null,
});

/**
 * Stand-in for the backend's mobile login until it exists (backend #2). Nothing leaves the
 * device: accounts live in the MockBackend, and the code is LEADS.mockOtpCode.
 *
 * Production builds refuse every call, so the fixed test code can never sign anyone in there.
 * Tokens are self-describing ("mock.a.{phone}.{expiry}") so they survive an app restart the way
 * real tokens do; the refresh token also carries the account's nonce, which logout rotates.
 */
export class MockAuthService implements AuthService {
  readonly kind = 'mock' as const;
  private readonly appEnv: MockAuthServiceOptions['appEnv'];
  private readonly backend: MockBackend;
  private readonly now: () => number;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly latencyMs: number;
  private readonly otps: MockOtpBook;
  /** Makes every access token distinct, as real ones are */
  private issued = 0;

  constructor({
    appEnv,
    backend,
    now = Date.now,
    sleep = defaultSleep,
    latencyMs = 600,
  }: MockAuthServiceOptions) {
    this.appEnv = appEnv;
    this.backend = backend;
    this.now = now;
    this.sleep = sleep;
    this.latencyMs = latencyMs;
    this.otps = new MockOtpBook(now);
  }

  /** Every method starts here: the mock does not exist in production builds. */
  private async begin(factor = 1) {
    await this.sleep(this.latencyMs * factor);
    if (this.appEnv === 'production') {
      throw new AuthError('not-configured', 'Sign-in is not available yet.');
    }
  }

  private issueTokens(account: MockAccount): AuthTokens {
    const now = this.now();
    const accessExpiresAt = now + AUTH.mockAccessTtlSeconds * 1000;
    const refreshExpiresAt = now + AUTH.mockRefreshTtlSeconds * 1000;
    return {
      accessToken: `mock.a.${account.phone}.${accessExpiresAt}.${(this.issued += 1)}`,
      refreshToken: `mock.r.${account.phone}.${refreshExpiresAt}.${account.refreshNonce}`,
      accessExpiresAt,
    };
  }

  /** The account a valid access token belongs to; "unauthorized" otherwise. */
  accountFor(accessToken: string): MockAccount {
    const [prefix, type, phone, expiry] = accessToken.split('.');
    const account = phone ? this.backend.account(phone) : undefined;
    if (prefix !== 'mock' || type !== 'a' || !account || !(Number(expiry) > this.now())) {
      throw new AuthError('unauthorized', 'Your session has expired. Please sign in again.');
    }
    return account;
  }

  async sendOtp(phone: string): Promise<void> {
    await this.begin();
    const error = validateLeadPhone(phone);
    if (error) throw new AuthError('validation', error);
    const key = normalizeIndianPhone(phone);
    const wait = this.otps.send(key);
    if (wait > 0) {
      throw new AuthError(
        'resend-too-soon',
        `Please wait ${wait}s before requesting another OTP`,
        wait,
      );
    }
    logger.debug(`[auth:mock] OTP for ${key}: ${LEADS.mockOtpCode}`);
  }

  async verifyOtp(phone: string, code: string): Promise<AuthSession & { isNewUser: boolean }> {
    await this.begin(0.5);
    const key = normalizeIndianPhone(phone);
    const result = this.otps.check(key, code);
    if (result !== 'ok') throw new AuthError(result, OTP_MESSAGES[result]);
    const { account, created } = this.backend.upsertAccount(key);
    return { user: toUser(account), tokens: this.issueTokens(account), isNewUser: created };
  }

  /** The website's sign-up: the code, then the account with the name, email and persona. */
  async register(
    phone: string,
    code: string,
    details: RegisterDetails,
  ): Promise<AuthSession & { isNewUser: boolean }> {
    await this.begin(0.5);
    const invalid =
      validateLeadName(details.fullName) ||
      validateLeadEmail(details.email) ||
      validateLeadPhone(phone);
    if (invalid) throw new AuthError('validation', invalid);
    const key = normalizeIndianPhone(phone);
    const result = this.otps.check(key, code);
    if (result !== 'ok') throw new AuthError(result, OTP_MESSAGES[result]);
    const { account, created } = this.backend.upsertAccount(key);
    const updated =
      this.backend.update(account.phone, (item) => {
        item.name = details.fullName.trim();
        item.email = details.email.trim().toLowerCase();
        item.userType = details.userType;
      }) ?? account;
    return { user: toUser(updated), tokens: this.issueTokens(updated), isNewUser: created };
  }

  async refresh(refreshToken: string): Promise<AuthTokens> {
    await this.begin(0.5);
    const [prefix, type, phone, expiry, nonce] = refreshToken.split('.');
    const account = phone ? this.backend.account(phone) : undefined;
    if (
      prefix !== 'mock' ||
      type !== 'r' ||
      !account ||
      !(Number(expiry) > this.now()) ||
      Number(nonce) !== account.refreshNonce
    ) {
      throw new AuthError('unauthorized', 'Your session has expired. Please sign in again.');
    }
    const rotated = this.backend.update(account.phone, (item) => {
      item.refreshNonce += 1;
    });
    return this.issueTokens(rotated ?? account);
  }

  async getProfile(accessToken: string): Promise<AuthUser> {
    await this.begin(0.5);
    return toUser(this.accountFor(accessToken));
  }

  async updateProfile(accessToken: string, changes: ProfileChanges): Promise<AuthUser> {
    await this.begin();
    const account = this.accountFor(accessToken);
    const nameError = validateLeadName(changes.name);
    if (nameError) throw new AuthError('validation', nameError);
    const emailError = validateLeadEmail(changes.email, { required: false });
    if (emailError) throw new AuthError('validation', emailError);
    const updated = this.backend.update(account.phone, (item) => {
      item.name = changes.name.trim();
      item.email = changes.email.trim();
    });
    return toUser(updated ?? account);
  }

  async logout(refreshToken: string): Promise<void> {
    await this.begin(0.5);
    const phone = refreshToken.split('.')[2];
    if (phone) {
      this.backend.update(phone, (item) => {
        item.refreshNonce += 1;
      });
    }
  }

  async deleteAccount(accessToken: string, code: string): Promise<void> {
    await this.begin();
    const account = this.accountFor(accessToken);
    const result = this.otps.check(account.phone, code);
    if (result !== 'ok') throw new AuthError(result, OTP_MESSAGES[result]);
    this.backend.deleteAccount(account.phone);
    logger.debug('[auth:mock] account deleted (mock, nothing sent anywhere)');
  }
}
