import { LEADS, type LeadOtpSource, type LeadServiceKind } from '@/config/leads';
import { env, otpTestNumbers } from '@/lib/env';

import { ApiLeadService } from './api';
import { EnquiryPostSubmitter } from './enquiry-post';
import { MockLeadService } from './mock';
import type { LeadService } from './types';
import { ApiOtp, WebsiteOtpLeadService } from './website-otp';

export * from './types';
export {
  buildAccountDeletionPayload,
  buildContactLeadPayload,
  buildLeadPayload,
  EXPERT_ADVICE_EMAIL,
  leadMessage,
} from './payload';
export { MockLeadService, type MockOutcome } from './mock';
export { ApiLeadService } from './api';
export { ENQUIRY_POST_PATH, EnquiryPostSubmitter } from './enquiry-post';
export { ApiOtp, WebsiteOtpLeadService, websiteOtpUrls } from './website-otp';

/** The service for a configuration (src/config/leads.ts), chosen by config, not code edits. */
export function createLeadService(
  config: {
    service: LeadServiceKind;
    apiBaseUrl: string;
    otp?: LeadOtpSource;
    websiteOtpBaseUrl?: string;
    /** Real leads to enquiry/post (website OTP first). Off until the user approves */
    realEnquiries?: boolean;
  } = LEADS,
  appEnv: 'development' | 'staging' | 'production' = env.appEnv,
  testNumbers: readonly string[] = otpTestNumbers,
  apiUrl: string = env.apiUrl,
): LeadService {
  if (config.service === 'api') return new ApiLeadService(config.apiBaseUrl);
  const mock = new MockLeadService({ appEnv });
  const real = Boolean(config.realEnquiries);
  // Real leads always verify the phone with the website's OTP first, as the website does
  if ((config.otp === 'website' || real) && config.websiteOtpBaseUrl) {
    // Outside production, real SMS go only to the test numbers (none configured = none allowed)
    const allowed = appEnv === 'production' ? undefined : testNumbers;
    const submitter = real ? new EnquiryPostSubmitter(apiUrl) : mock;
    return new WebsiteOtpLeadService(
      new ApiOtp(config.websiteOtpBaseUrl),
      submitter,
      appEnv,
      allowed,
    );
  }
  return mock;
}

let instance: LeadService | null = null;

/** The app's lead service (one instance, so OTP state survives between screens). */
export function leadService(): LeadService {
  instance ??= createLeadService();
  return instance;
}

/** Tests: use a specific service. */
export function setLeadService(service: LeadService | null) {
  instance = service;
}
