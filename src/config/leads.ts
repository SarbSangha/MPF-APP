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

export const LEADS = {
  service: 'mock' as LeadServiceKind,
  /** Base URL of the backend's app lead endpoints; empty = not configured */
  apiBaseUrl: '',
  /** OFF: switching to "website" sends real SMS (client approval needed; docs/api-inventory.md) */
  otp: 'mock' as LeadOtpSource,
  /** The website origin serving /api/lead/*; no trailing slash, no redirect (confirm the host first) */
  websiteOtpBaseUrl: 'https://www.mypropertyfact.in',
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
