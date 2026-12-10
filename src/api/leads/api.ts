import { assertWriteAllowed } from '../write-guard';
import { LeadError, type LeadPayload, type LeadService } from './types';

/**
 * Expected backend contract for app leads (backend item #3; client questions 1 and 11).
 * The website runs its OTP on its own Next.js server (api/lead/send-otp, an in-memory store)
 * and enquiry/post never checks it, so the app needs server-side endpoints like these:
 *
 *   POST {apiBaseUrl}otp/send     { phone: "9811022233" }                 → 204 | 429 { retryAfterSeconds }
 *   POST {apiBaseUrl}otp/verify   { phone, code: "1234" }                 → 200 { token } | 400 { error: "invalid" | "expired" | "attempts" }
 *   POST {apiBaseUrl}enquiries    LeadPayload + { enquirySource: "app" }  Authorization: Bearer {token}
 *                                                                         → 201 { reference }
 *
 * The token proves the phone was verified; the server must reject enquiries without one.
 *
 * Until those exist this stub refuses every call. It also goes through assertWriteAllowed, so
 * even a configured stub can't write from a development build or outside the lead endpoints.
 */
export class ApiLeadService implements LeadService {
  readonly kind = 'api' as const;
  readonly otpSource = 'api' as const;

  constructor(private readonly apiBaseUrl: string) {}

  private notConfigured(path: string): never {
    assertWriteAllowed('POST', `${this.apiBaseUrl}${path}`);
    throw new LeadError(
      'not-configured',
      'Enquiries are not available yet. Please call or WhatsApp us instead.',
    );
  }

  sendOtp(_phone: string): Promise<void> {
    return Promise.resolve().then(() => this.notConfigured('otp/send'));
  }

  verifyOtp(_phone: string, _code: string): Promise<{ token: string }> {
    return Promise.resolve().then(() => this.notConfigured('otp/verify'));
  }

  submit(_payload: LeadPayload, _token: string): Promise<{ reference: string }> {
    return Promise.resolve().then(() => this.notConfigured('enquiries'));
  }

  /** The backend's own session will prove the phone; until then there is nothing to trust */
  tokenForVerifiedPhone(_phone: string): { token: string } {
    throw new LeadError('not-configured', 'Please verify your mobile number again.');
  }
}
