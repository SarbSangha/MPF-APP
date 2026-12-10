import { z } from 'zod';

import { normalizeIndianPhone } from '../domain/lead-validation';
import { assertWriteAllowed } from '../write-guard';
import {
  AuthError,
  type AuthService,
  type AuthSession,
  type AuthTokens,
  type AuthUser,
  type PortalPersona,
  type ProfileChanges,
  type RegisterDetails,
} from './types';

/**
 * Owner / broker accounts on the real backend (user decision, 4 Dec 2026), through the same
 * routes as the website's "Post a Property" sign-in (my-property-fact BrokerLoginModal.jsx):
 *
 *   POST {webOrigin}/api/broker/send-otp    { phone }                                   → SMS (4 digits)
 *   POST {webOrigin}/api/broker/login-otp   { phone, otp }                              → existing account
 *   POST {webOrigin}/api/broker/verify-otp  { phone, otp, fullName, email, userType }   → new account
 *   GET  {apiBaseUrl}users/me               Authorization: Bearer                       → profile
 *
 * The website's server adds the backend's broker secret header, so the app never
 * holds it. Both verify routes answer with the backend's JSON unchanged: the access token (read
 * where the website reads it, lib/apiAuth.js extractAccessToken), a refresh token and the user.
 *
 * Not available to the app (and not on the write allow-list): token refresh (the backend reads
 * it from a cookie), profile edits, server logout and account deletion. An expired token means
 * "sign in again"; logout forgets the tokens on the phone; deletion is a request to support.
 */

/** The website keeps its token cookie for 7 days; used when the token carries no expiry */
const FALLBACK_TOKEN_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

const rawUserSchema = z
  .object({
    id: z.union([z.number(), z.string()]).nullish(),
    userId: z.union([z.number(), z.string()]).nullish(),
    fullName: z.string().nullish(),
    name: z.string().nullish(),
    email: z.string().nullish(),
    phone: z.union([z.string(), z.number()]).nullish(),
    phoneNumber: z.union([z.string(), z.number()]).nullish(),
    mobile: z.union([z.string(), z.number()]).nullish(),
    userType: z.string().nullish(),
    persona: z.string().nullish(),
  })
  .passthrough();

/** The verify routes' body: the backend's login response, passed through by the website */
export const brokerAuthResponseSchema = z
  .object({
    success: z.boolean().nullish(),
    message: z.string().nullish(),
    error: z.string().nullish(),
    token: z.string().nullish(),
    accessToken: z.string().nullish(),
    access_token: z.string().nullish(),
    jwt: z.string().nullish(),
    refreshToken: z.string().nullish(),
    /** Token lifetime; the live backend answers 86400000 (ms, 1 day; checked 4 Dec 2026) */
    expiresIn: z.number().nullish(),
    user: rawUserSchema.nullish(),
    data: z
      .object({
        token: z.string().nullish(),
        accessToken: z.string().nullish(),
        refreshToken: z.string().nullish(),
        user: rawUserSchema.nullish(),
      })
      .passthrough()
      .nullish(),
  })
  .passthrough();

/** users/me: the user, at the top level or under `user` / `data` */
export const profileResponseSchema = rawUserSchema.extend({
  user: rawUserSchema.nullish(),
  data: rawUserSchema.nullish(),
});

type RawUser = z.infer<typeof rawUserSchema>;

const personaOf = (value: string | null | undefined): PortalPersona | null => {
  const upper = (value ?? '').toUpperCase();
  if (upper === 'OWNER' || upper === 'PROPERTY_OWNER') return 'OWNER';
  if (upper === 'BROKER') return 'BROKER';
  return null;
};

/** The app's user from the backend's, with the number used to sign in as the fallback */
export function toAuthUser(raw: RawUser | null | undefined, phone: string): AuthUser {
  const rawPhone = String(raw?.phone ?? raw?.phoneNumber ?? raw?.mobile ?? '');
  return {
    id: String(raw?.id ?? raw?.userId ?? ''),
    phone: normalizeIndianPhone(rawPhone) || normalizeIndianPhone(phone),
    name: (raw?.fullName ?? raw?.name ?? '').trim(),
    email: (raw?.email ?? '').trim(),
    userType: personaOf(raw?.userType ?? raw?.persona),
  };
}

/**
 * When a token with this `expiresIn` ends. The backend answers milliseconds (86400000 = 1 day);
 * a small number is read as seconds, the usual OAuth unit.
 */
export function lifetimeEnd(expiresIn: number | null | undefined, now: number): number | null {
  if (!expiresIn || expiresIn <= 0) return null;
  return now + (expiresIn > 10_000_000 ? expiresIn : expiresIn * 1000);
}

/** When a JWT expires (its `exp`), or null when it can't be read */
export function jwtExpiry(token: string): number | null {
  const payload = token.split('.')[1];
  if (!payload) return null;
  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const json = JSON.parse(globalThis.atob(padded)) as { exp?: unknown };
    return typeof json.exp === 'number' ? json.exp * 1000 : null;
  } catch {
    return null;
  }
}

/**
 * An error from the website / backend as the app's kinds. The website passes the backend's
 * status and message through (404 or error "account_not_found" = no account for the number).
 */
export function authErrorFrom(
  status: number,
  body: { message?: string | null; error?: string | null } | null,
): AuthError {
  const message = body?.message?.trim() || '';
  const text = `${body?.error ?? ''} ${message}`;
  if (status === 404 || /account_not_found|not\s+found|no account/i.test(text)) {
    return new AuthError(
      'account-not-found',
      'No account with this number yet. Create one to post your property.',
    );
  }
  if (status === 429 || /wait/i.test(text)) {
    const seconds = Number(/(\d+)\s*s/i.exec(text)?.[1]);
    return new AuthError(
      'resend-too-soon',
      message || 'Please wait before requesting another OTP.',
      Number.isFinite(seconds) ? seconds : undefined,
    );
  }
  if (/expired/i.test(text)) {
    return new AuthError('expired-code', message || 'OTP expired. Please request a new code.');
  }
  if (/attempt/i.test(text)) {
    return new AuthError(
      'too-many-attempts',
      message || 'Too many incorrect attempts. Please request a new OTP.',
    );
  }
  if (/otp|code/i.test(text) && /invalid|incorrect|wrong|mismatch/i.test(text)) {
    return new AuthError('invalid-code', message || 'Invalid code. Please try again.');
  }
  if (status === 401 || status === 403) {
    return new AuthError('unauthorized', 'Your session has expired. Please sign in again.');
  }
  if (status >= 400 && status < 500) {
    return new AuthError('validation', message || 'Please check your details and try again.');
  }
  return new AuthError(
    'server',
    status === 503
      ? 'Sign-in is temporarily unavailable. Please try again shortly.'
      : 'Something went wrong. Please try again.',
  );
}

export class ApiAuthService implements AuthService {
  readonly kind = 'api' as const;

  constructor(
    private readonly apiBaseUrl: string,
    private readonly webOrigin: string,
    private readonly now: () => number = Date.now,
  ) {}

  private route(name: 'send-otp' | 'login-otp' | 'verify-otp') {
    return `${this.webOrigin.replace(/\/+$/, '')}/api/broker/${name}`;
  }

  private async post(url: string, body: Record<string, unknown>): Promise<unknown> {
    assertWriteAllowed('POST', url);
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
      });
    } catch {
      throw new AuthError('network', 'No internet connection. Please try again.');
    }
    const json = (await response.json().catch(() => null)) as {
      message?: string;
      error?: string;
    } | null;
    if (!response.ok) throw authErrorFrom(response.status, json);
    return json;
  }

  async sendOtp(phone: string): Promise<void> {
    await this.post(this.route('send-otp'), { phone: normalizeIndianPhone(phone) });
  }

  /** The session from a verify route's answer (profile from users/me when the body has none) */
  private async session(json: unknown, phone: string): Promise<AuthSession> {
    const parsed = brokerAuthResponseSchema.safeParse(json);
    const body = parsed.success ? parsed.data : null;
    const accessToken =
      body?.token ??
      body?.accessToken ??
      body?.access_token ??
      body?.jwt ??
      body?.data?.token ??
      body?.data?.accessToken ??
      '';
    if (!accessToken) {
      throw new AuthError('server', 'Sign-in did not complete. Please try again.');
    }
    const tokens: AuthTokens = {
      accessToken,
      refreshToken: body?.refreshToken ?? body?.data?.refreshToken ?? '',
      accessExpiresAt:
        jwtExpiry(accessToken) ??
        lifetimeEnd(body?.expiresIn, this.now()) ??
        this.now() + FALLBACK_TOKEN_LIFETIME_MS,
    };
    let user = toAuthUser(body?.user ?? body?.data?.user, phone);
    if (!user.id || !user.name) {
      user = await this.getProfile(accessToken).catch(() => user);
    }
    return { user, tokens };
  }

  async verifyOtp(phone: string, code: string): Promise<AuthSession & { isNewUser: boolean }> {
    const number = normalizeIndianPhone(phone);
    const json = await this.post(this.route('login-otp'), { phone: number, otp: code.trim() });
    return { ...(await this.session(json, number)), isNewUser: false };
  }

  async register(
    phone: string,
    code: string,
    details: RegisterDetails,
  ): Promise<AuthSession & { isNewUser: boolean }> {
    const number = normalizeIndianPhone(phone);
    const json = await this.post(this.route('verify-otp'), {
      phone: number,
      otp: code.trim(),
      fullName: details.fullName.trim(),
      email: details.email.trim().toLowerCase(),
      userType: details.userType,
    });
    const session = await this.session(json, number);
    return {
      ...session,
      // The persona the user just chose, when the answer doesn't echo it
      user: { ...session.user, userType: session.user.userType ?? details.userType },
      isNewUser: true,
    };
  }

  /** The backend refreshes from a cookie the app doesn't have: an expired token = sign in again */
  refresh(_refreshToken: string): Promise<AuthTokens> {
    return Promise.reject(
      new AuthError('unauthorized', 'Your session has expired. Please sign in again.'),
    );
  }

  async getProfile(accessToken: string): Promise<AuthUser> {
    let response: Response;
    try {
      response = await fetch(`${this.apiBaseUrl}users/me`, {
        headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
      });
    } catch {
      throw new AuthError('network', 'No internet connection. Please try again.');
    }
    if (!response.ok) throw authErrorFrom(response.status, null);
    const parsed = profileResponseSchema.safeParse(await response.json().catch(() => null));
    if (!parsed.success) throw new AuthError('server', 'Could not read your profile.');
    return toAuthUser(parsed.data.user ?? parsed.data.data ?? parsed.data, '');
  }

  updateProfile(_accessToken: string, _changes: ProfileChanges): Promise<AuthUser> {
    return Promise.reject(
      new AuthError('not-configured', 'Profile changes are made on the website for now.'),
    );
  }

  /** Nothing to tell the server: the website's logout only clears its cookies */
  logout(_refreshToken: string): Promise<void> {
    return Promise.resolve();
  }

  deleteAccount(_accessToken: string, _code: string): Promise<void> {
    return Promise.reject(
      new AuthError('not-configured', 'Account deletion is handled by our support team.'),
    );
  }
}
