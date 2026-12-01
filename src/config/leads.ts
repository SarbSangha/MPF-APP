import { env } from '@/lib/env';

import { WEB_ORIGIN } from './web';

/**
 * Lead forms (Enquire, Get price, Request callback, Brochure, Expert Advice).
 *
 * `service` picks the implementation (src/api/leads): "mock" until the backend provides app
 * endpoints for OTP and OTP-verified enquiries; "api" switches to them without UI changes.
 * Writes to the API are also blocked by src/api/write-guard.ts unless every condition there holds.
 *
 * TODO(backend #3): set service "api" and apiBaseUrl once the app lead endpoints exist.
 */
export type LeadServiceKind = 'mock' | 'api';
/**
 * Where OTP codes come from while `service` is "mock":
 * - "mock": nothing leaves the device; the code is mockOtpCode.
 * - "website": the website's own lead OTP routes (POST {websiteOtpBaseUrl}/api/lead/send-otp and
 *   /verify-otp) send a real SMS and check the code. The enquiry itself still goes to the mock.
 *   The write guard allows exactly those two URLs, and only while this is "website".
 */
export type LeadOtpSource = 'mock' | 'website';

/**
 * REAL LEADS: enquiries to the API's enquiry/post (the client's CRM), with the website's OTP
 * first. ON in staging and production since 1 Dec 2026 (the user confirmed the sales team expects
 * app leads). Staging still texts only the OTP_TEST_NUMBERS, so its leads come from testers;
 * development stays on the mock and never sends anything.
 */
const REAL_ENQUIRIES_BY_ENV: Record<typeof env.appEnv, boolean> = {
  development: false,
  staging: true,
  production: true,
};

const OTP_BY_ENV: Record<typeof env.appEnv, LeadOtpSource> = {
  development: 'mock',
  staging: 'website',
  production: 'website',
};

export const LEADS = {
  service: 'mock' as LeadServiceKind,
  /** Base URL of the backend's app lead endpoints; empty = not configured */
  apiBaseUrl: '',
  /**
   * Per build variant. "website" sends real SMS, so it is on only in staging, and there only to
   * the numbers in the EAS variable OTP_TEST_NUMBERS (lib/env.ts otpTestNumbers).
   */
  otpByEnv: OTP_BY_ENV,
  realEnquiriesByEnv: REAL_ENQUIRIES_BY_ENV,
  /** This build sends real leads (from realEnquiriesByEnv) */
  realEnquiries: REAL_ENQUIRIES_BY_ENV[env.appEnv],
  /** This build's OTP source (from otpByEnv) */
  otp: OTP_BY_ENV[env.appEnv],
  /** The website origin serving /api/lead/* (the canonical host: www redirects, and a redirect fails) */
  websiteOtpBaseUrl: WEB_ORIGIN,
  /** Website parity (popupform.js requires email). Client question 22: optional may convert better */
  emailRequired: true,
  /** The website's OTP length (hooks/useLeadOtp.js, 4-digit auto-verify) */
  otpLength: 4,
  /** Seconds before "Resend code" is allowed (website RESEND_SECONDS) */
  otpResendSeconds: 30,
  /** Codes expire after this long (the website's server store uses 5 minutes) */
  otpTtlSeconds: 300,
  /** Wrong codes before the code is discarded (website leadOtpStore MAX_ATTEMPTS) */
  otpMaxAttempts: 5,
  /**
   * Mock only, never in production builds: the code that verifies in development and staging
   * (documented in README → Lead forms). Production + mock = submissions fail visibly.
   */
  mockOtpCode: '2468',
} as const;
