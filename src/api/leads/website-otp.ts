import { z } from 'zod';

import { normalizeIndianPhone, validateLeadPhone } from '../domain/lead-validation';
import { assertWriteAllowed, websiteOtpRouteUrls } from '../write-guard';
import { LeadError, type LeadPayload, type LeadService } from './types';
import { EnquiryPostSubmitter } from './enquiry-post';
import type { MockLeadService } from './mock';

/**
 * The website's own lead OTP routes (Next.js server, not the API):
 *
 *   POST {base}/api/lead/send-otp    { phone: "9811022233" }
 *     200 { success: true, message: "OTP sent successfully" }
 *     400 { success: false, message: <phone rule> }     429 "Please wait 12s before…"
 *     503 "OTP service is temporarily unavailable…"     500 other
 *   POST {base}/api/lead/verify-otp  { phone, otp: "1234" }
 *     200 { success: true, message: "OTP verified" }
 *     400 "OTP expired or not sent…" | "OTP has expired…" | "Too many incorrect attempts…"
 *         | "Invalid OTP…" | "Please enter the OTP" | <phone rule>
 *
 * Read from the website source (app/api/lead/*, lib/leadOtpStore.js, lib/leadOtpClient.js):
 * 4-digit code, 5-minute expiry, 30 s resend cooldown, 5 wrong attempts, single use. No cookie,
 * session, CSRF token, captcha or Origin check. Verify returns no proof token, and enquiry/post
 * doesn't ask for one (client question 1), so verification only protects the form, as on the web.
 * The SMS keys stay on the website's server; the app never sees them.
 */
/** The two exact URLs for a website origin: the only ones the write guard lets through. */
export function websiteOtpUrls(baseUrl: string) {
  const [send = '', verify = ''] = websiteOtpRouteUrls(baseUrl);
  return { send, verify };
}

const responseSchema = z.object({
  success: z.boolean(),
  message: z.string().optional(),
});

/**
 * The website sends the SMS before it answers, and its SMS provider can take well over 15 s
 * (seen on a staging phone, 14 Oct 2026). The website itself waits as long as it takes.
 */
const TIMEOUT_MS = 60_000;
const GENERIC = 'Could not send OTP. Please try again.';
/** post() status when the website gave no answer within TIMEOUT_MS */
const TIMED_OUT = -1;

type Fetch = typeof fetch;

/** Sends and verifies lead OTPs through the website's routes. */
export class ApiOtp {
  private readonly urls: ReturnType<typeof websiteOtpUrls>;

  constructor(
    baseUrl: string,
    private readonly fetchImpl: Fetch = (input, init) => fetch(input, init),
  ) {
    this.urls = websiteOtpUrls(baseUrl);
  }

  async send(phone: string): Promise<void> {
    const { status, message } = await this.post(this.urls.send, {
      phone: normalizeIndianPhone(phone),
    });
    // No answer in time: the website keeps the code once the request arrives, and the SMS may
    // still come, so show the code screen (Resend opens after the cooldown) rather than an error
    if (status === 200 || status === TIMED_OUT) return;
    if (status === 400) throw new LeadError('validation', message ?? GENERIC);
    if (status === 429) {
      const wait = Number(/(\d+)\s*s\b/.exec(message ?? '')?.[1] ?? 30);
      throw new LeadError(
        'resend-too-soon',
        message ?? `Please wait ${wait}s before requesting another OTP`,
        wait,
      );
    }
    throw new LeadError('server', message ?? GENERIC);
  }

  async verify(phone: string, code: string): Promise<void> {
    const { status, message = '' } = await this.post(this.urls.verify, {
      phone: normalizeIndianPhone(phone),
      otp: code.trim(),
    });
    if (status === 200) return;
    if (status === TIMED_OUT) {
      throw new LeadError('network', 'Checking the code is taking too long. Please try again.');
    }
    if (status === 400) {
      if (/too many/i.test(message)) throw new LeadError('too-many-attempts', message);
      if (/expired|not sent/i.test(message)) throw new LeadError('expired-code', message);
      if (/invalid otp/i.test(message)) {
        throw new LeadError('invalid-code', 'Invalid code. Please try again.');
      }
      throw new LeadError('validation', message || 'Please check the code.');
    }
    throw new LeadError('server', message || 'Verification failed. Please try again.');
  }

  /** One POST; resolves with the status (200 only when the body says success) and message. */
  private async post(
    url: string,
    body: Record<string, string>,
  ): Promise<{ status: number; message?: string }> {
    // Layer 1 of the write guard (the fetch wrapper is layer 2)
    assertWriteAllowed('POST', url);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
        // A redirect would send the request somewhere the guard never saw
        redirect: 'error',
        signal: controller.signal,
      });
    } catch (error) {
      if (controller.signal.aborted) return { status: TIMED_OUT };
      // expo/fetch throws when the server answers with a redirect (redirect: 'error')
      if (error instanceof Error && /redirect/i.test(error.message)) {
        throw new LeadError('server', 'Something went wrong on our side. Please try again.');
      }
      throw new LeadError('network', 'No internet connection. Please try again.');
    } finally {
      clearTimeout(timer);
    }
    if (response.redirected) {
      throw new LeadError('server', 'Something went wrong on our side. Please try again.');
    }
    const parsed = responseSchema.safeParse(await response.json().catch(() => null));
    const message = parsed.success ? parsed.data.message : undefined;
    const ok = response.status === 200 && parsed.success && parsed.data.success;
    return { status: ok ? 200 : response.status === 200 ? 500 : response.status, message };
  }
}

/**
 * Codes from the website's OTP routes. The enquiry goes to the mock (staging tests: nothing
 * reaches the CRM) or, once real leads are approved, to enquiry/post (EnquiryPostSubmitter).
 * submit() needs a token from verifyOtp(), so an unverified phone can't send a lead.
 */
export class WebsiteOtpLeadService implements LeadService {
  readonly kind: 'mock' | 'api';
  readonly otpSource = 'website' as const;
  private readonly tokens = new Set<string>();

  constructor(
    private readonly otp: ApiOtp,
    private readonly submitter: MockLeadService | EnquiryPostSubmitter,
    private readonly appEnv: 'development' | 'staging' | 'production',
    /** Staging: only these numbers get a real SMS (OTP_TEST_NUMBERS). Undefined = no list */
    private readonly allowedNumbers?: readonly string[],
  ) {
    this.kind = submitter instanceof EnquiryPostSubmitter ? 'api' : 'mock';
  }

  /** The mock can't take enquiries in production, so don't text a code for one */
  private refuseInProduction() {
    if (this.appEnv === 'production' && this.kind === 'mock') {
      throw new LeadError(
        'not-configured',
        'Enquiries are not available yet. Please call us instead.',
      );
    }
  }

  async sendOtp(phone: string): Promise<void> {
    this.refuseInProduction();
    const error = validateLeadPhone(phone);
    if (error) throw new LeadError('validation', error);
    if (this.allowedNumbers && !this.allowedNumbers.includes(normalizeIndianPhone(phone))) {
      throw new LeadError(
        'not-configured',
        'Test build: OTP disabled for this number. No SMS was sent.',
      );
    }
    await this.otp.send(phone);
  }

  async verifyOtp(phone: string, code: string): Promise<{ token: string }> {
    this.refuseInProduction();
    await this.otp.verify(phone, code);
    if (this.submitter instanceof EnquiryPostSubmitter) {
      const token = `verified-${normalizeIndianPhone(phone)}-${Date.now()}`;
      this.tokens.add(token);
      return { token };
    }
    return { token: this.submitter.issueToken(phone) };
  }

  tokenForVerifiedPhone(phone: string): { token: string } {
    this.refuseInProduction();
    const error = validateLeadPhone(phone);
    if (error) throw new LeadError('validation', error);
    // Staging: a number verified by the test account login must still be a test number
    if (this.allowedNumbers && !this.allowedNumbers.includes(normalizeIndianPhone(phone))) {
      throw new LeadError('not-configured', 'Test build: leads only from the test numbers.');
    }
    if (this.submitter instanceof EnquiryPostSubmitter) {
      const token = `device-verified-${normalizeIndianPhone(phone)}-${Date.now()}`;
      this.tokens.add(token);
      return { token };
    }
    return { token: this.submitter.issueToken(phone) };
  }

  async submit(payload: LeadPayload, token: string): Promise<{ reference: string }> {
    if (!(this.submitter instanceof EnquiryPostSubmitter)) {
      return this.submitter.submit(payload, token);
    }
    if (!this.tokens.has(token)) {
      throw new LeadError('validation', 'Please verify your mobile number first.');
    }
    const result = await this.submitter.submit(payload);
    // One verification, one lead (a retry after a failure keeps the token)
    this.tokens.delete(token);
    return result;
  }
}
