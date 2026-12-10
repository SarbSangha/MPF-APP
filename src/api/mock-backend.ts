import { LEADS } from '@/config/leads';

/**
 * The pretend server behind the mock services (auth now; saved projects and listings next).
 * It keeps accounts on the device so a mock account survives logout and app restarts, the way a
 * real account would. Development and staging only: the mock services refuse to run in
 * production builds, and nothing here ever leaves the phone.
 */
export interface KeyValueStorage {
  getString(key: string): string | undefined;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export interface MockAccount {
  id: string;
  phone: string;
  name: string;
  email: string;
  /** The portal persona chosen at sign-up */
  userType?: 'OWNER' | 'BROKER';
  /** A refresh token is valid only while it carries this value (rotated on refresh and logout) */
  refreshNonce: number;
  /** Per-feature account data (saved projects, listings), keyed by feature */
  data: Record<string, unknown>;
}

interface MockBackendState {
  accounts: Record<string, MockAccount>;
  nextId: number;
}

const STORAGE_KEY = 'mpf.mock-backend';

export class MockBackend {
  private state: MockBackendState;

  constructor(private readonly storage: KeyValueStorage) {
    this.state = this.read();
  }

  private read(): MockBackendState {
    try {
      const raw = this.storage.getString(STORAGE_KEY);
      if (raw) return JSON.parse(raw) as MockBackendState;
    } catch {
      // A corrupt mock store just starts empty
    }
    return { accounts: {}, nextId: 1 };
  }

  private write() {
    this.storage.set(STORAGE_KEY, JSON.stringify(this.state));
  }

  account(phone: string): MockAccount | undefined {
    return this.state.accounts[phone];
  }

  /** The account for a number, created on first login. */
  upsertAccount(phone: string): { account: MockAccount; created: boolean } {
    const existing = this.state.accounts[phone];
    if (existing) return { account: existing, created: false };
    const account: MockAccount = {
      id: `mock-user-${this.state.nextId}`,
      phone,
      name: '',
      email: '',
      refreshNonce: 1,
      data: {},
    };
    this.state.nextId += 1;
    this.state.accounts[phone] = account;
    this.write();
    return { account, created: true };
  }

  update(phone: string, change: (account: MockAccount) => void): MockAccount | undefined {
    const account = this.state.accounts[phone];
    if (!account) return undefined;
    change(account);
    this.write();
    return account;
  }

  deleteAccount(phone: string) {
    delete this.state.accounts[phone];
    this.write();
  }
}

export type OtpCheck = 'ok' | 'invalid-code' | 'expired-code' | 'too-many-attempts';

interface OtpRecord {
  expiresAt: number;
  attempts: number;
  lastSentAt: number;
}

/**
 * The website's OTP rules (lib/leadOtpStore.js) for the mock services: resend cooldown, expiry
 * and a limit on wrong attempts. The code is always LEADS.mockOtpCode.
 */
export class MockOtpBook {
  private readonly records = new Map<string, OtpRecord>();

  constructor(private readonly now: () => number) {}

  /** Seconds to wait before another code may be sent, or 0 after sending one. */
  send(phone: string): number {
    const now = this.now();
    const existing = this.records.get(phone);
    const cooldownMs = LEADS.otpResendSeconds * 1000;
    if (existing && now - existing.lastSentAt < cooldownMs) {
      return Math.ceil((cooldownMs - (now - existing.lastSentAt)) / 1000);
    }
    this.records.set(phone, {
      expiresAt: now + LEADS.otpTtlSeconds * 1000,
      attempts: 0,
      lastSentAt: now,
    });
    return 0;
  }

  check(phone: string, code: string): OtpCheck {
    const record = this.records.get(phone);
    if (!record) return 'expired-code';
    if (this.now() > record.expiresAt) {
      this.records.delete(phone);
      return 'expired-code';
    }
    if (record.attempts >= LEADS.otpMaxAttempts) {
      this.records.delete(phone);
      return 'too-many-attempts';
    }
    if (code.trim() !== LEADS.mockOtpCode) {
      record.attempts += 1;
      return 'invalid-code';
    }
    this.records.delete(phone);
    return 'ok';
  }
}
