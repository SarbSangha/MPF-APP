import { LEADS, type LeadOtpSource, type LeadServiceKind } from '@/config/leads';
import { env, otpTestNumbers } from '@/lib/env';

import { ApiLeadService } from './api';
import { MockLeadService } from './mock';
import type { LeadService } from './types';
import { ApiOtp, WebsiteOtpLeadService } from './website-otp';

export * from './types';
export { buildLeadPayload, EXPERT_ADVICE_EMAIL, leadMessage } from './payload';
export { MockLeadService, type MockOutcome } from './mock';
export { ApiLeadService } from './api';
export { ApiOtp, WebsiteOtpLeadService, websiteOtpUrls } from './website-otp';

/** The service for a configuration (src/config/leads.ts), chosen by config, not code edits. */
export function createLeadService(
  config: {
    service: LeadServiceKind;
    apiBaseUrl: string;
    otp?: LeadOtpSource;
    websiteOtpBaseUrl?: string;
  } = LEADS,
  appEnv: 'development' | 'staging' | 'production' = env.appEnv,
  testNumbers: readonly string[] = otpTestNumbers,
): LeadService {
  if (config.service === 'api') return new ApiLeadService(config.apiBaseUrl);
  const mock = new MockLeadService({ appEnv });
  if (config.otp === 'website' && config.websiteOtpBaseUrl) {
    // Staging sends real SMS only to the test numbers (none configured = none allowed)
    const allowed = appEnv === 'production' ? undefined : testNumbers;
    return new WebsiteOtpLeadService(new ApiOtp(config.websiteOtpBaseUrl), mock, appEnv, allowed);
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
