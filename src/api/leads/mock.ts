import { LEADS } from '@/config/leads';
import { logger } from '@/lib/logger';

import { normalizeIndianPhone, validateLeadPhone } from '../domain/lead-validation';
import { LeadError, leadPayloadSchema, type LeadPayload, type LeadService } from './types';

/** Outcome of the next submit, for trying the error and offline states (development only). */
export type MockOutcome = 'success' | 'server-error' | 'offline';

export interface MockLeadServiceOptions {
  appEnv: 'development' | 'staging' | 'production';
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  latencyMs?: number;
}

interface OtpRecord {
  expiresAt: number;
  attempts: number;
  lastSentAt: number;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Stand-in for the backend until it has app lead endpoints. Nothing leaves the device.
 *
 * - OTP rules copy the website's server (lib/leadOtpStore.js): 30 s resend cooldown, 5-minute
 *   expiry, 5 wrong attempts. The code is LEADS.mockOtpCode in development and staging builds;
 *   production builds refuse to "send" one, so a mock can never look like a real submission.
 * - submit() validates the payload against the website's enquiry fields and logs it in
 *   development. `nextOutcome` simulates a server error or no connection.
 */
export class MockLeadService implements LeadService {
  readonly kind = 'mock' as const;
  readonly otpSource = 'mock' as const;
  /** Development only: what the next submit() does */
  nextOutcome: MockOutcome = 'success';
  readonly submitted: LeadPayload[] = [];
  private readonly otps = new Map<string, OtpRecord>();
  private readonly tokens = new Set<string>();
  private readonly now: () => number;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly latencyMs: number;
  private readonly appEnv: MockLeadServiceOptions['appEnv'];

  constructor({
    appEnv,
    now = Date.now,
    sleep = defaultSleep,
    latencyMs = 700,
  }: MockLeadServiceOptions) {
    this.appEnv = appEnv;
    this.now = now;
    this.sleep = sleep;
    this.latencyMs = latencyMs;
  }

  async sendOtp(phone: string): Promise<void> {
    await this.sleep(this.latencyMs);
    if (this.appEnv === 'production') {
      throw new LeadError(
        'not-configured',
        'Enquiries are not available yet. Please call us instead.',
      );
    }
    const error = validateLeadPhone(phone);
    if (error) throw new LeadError('validation', error);
    const key = normalizeIndianPhone(phone);
    const existing = this.otps.get(key);
    const now = this.now();
    const cooldownMs = LEADS.otpResendSeconds * 1000;
    if (existing && now - existing.lastSentAt < cooldownMs) {
      const wait = Math.ceil((cooldownMs - (now - existing.lastSentAt)) / 1000);
      throw new LeadError(
        'resend-too-soon',
        `Please wait ${wait}s before requesting another OTP`,
        wait,
      );
    }
    this.otps.set(key, {
      expiresAt: now + LEADS.otpTtlSeconds * 1000,
      attempts: 0,
      lastSentAt: now,
    });
    logger.debug(`[leads:mock] OTP for ${key}: ${LEADS.mockOtpCode}`);
  }

  async verifyOtp(phone: string, code: string): Promise<{ token: string }> {
    await this.sleep(this.latencyMs / 2);
    // The fixed test code must never verify in a production build, whatever state got here
    if (this.appEnv === 'production') {
      throw new LeadError(
        'not-configured',
        'Enquiries are not available yet. Please call us instead.',
      );
    }
    const key = normalizeIndianPhone(phone);
    const record = this.otps.get(key);
    if (!record) {
      throw new LeadError('expired-code', 'OTP expired or not sent. Please request a new code.');
    }
    if (this.now() > record.expiresAt) {
      this.otps.delete(key);
      throw new LeadError('expired-code', 'OTP has expired. Please request a new code.');
    }
    if (record.attempts >= LEADS.otpMaxAttempts) {
      this.otps.delete(key);
      throw new LeadError(
        'too-many-attempts',
        'Too many incorrect attempts. Please request a new OTP.',
      );
    }
    if (code.trim() !== LEADS.mockOtpCode) {
      record.attempts += 1;
      throw new LeadError('invalid-code', 'Invalid code. Please try again.');
    }
    this.otps.delete(key);
    return { token: this.issueToken(key) };
  }

  /**
   * A token submit() accepts. Also used when another service verified the phone (the website's
   * OTP routes), because the enquiry still goes to this mock.
   */
  issueToken(phone: string): string {
    const token = `mock-${normalizeIndianPhone(phone)}-${this.now()}`;
    this.tokens.add(token);
    return token;
  }

  tokenForVerifiedPhone(phone: string): { token: string } {
    const error = validateLeadPhone(phone);
    if (error) throw new LeadError('validation', error);
    return { token: this.issueToken(phone) };
  }

  async submit(payload: LeadPayload, token: string): Promise<{ reference: string }> {
    await this.sleep(this.latencyMs);
    if (this.appEnv === 'production') {
      throw new LeadError(
        'not-configured',
        'Enquiries are not available yet. Please call us instead.',
      );
    }
    if (!this.tokens.has(token)) {
      throw new LeadError('validation', 'Please verify your mobile number first.');
    }
    const parsed = leadPayloadSchema.safeParse(payload);
    if (!parsed.success) {
      throw new LeadError('validation', 'Some details are missing. Please check the form.');
    }
    const outcome = this.nextOutcome;
    this.nextOutcome = 'success';
    if (outcome === 'offline') {
      throw new LeadError('network', 'No internet connection. Your details are saved; try again.');
    }
    if (outcome === 'server-error') {
      throw new LeadError('server', 'Something went wrong on our side. Please try again.');
    }
    this.tokens.delete(token);
    this.submitted.push(parsed.data);
    logger.debug('[leads:mock] lead (not sent anywhere)', parsed.data);
    return { reference: `MOCK-${this.submitted.length}` };
  }
}
