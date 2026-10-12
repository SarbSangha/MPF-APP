import { LEADS, type LeadServiceKind } from '@/config/leads';
import { env } from '@/lib/env';

import { ApiLeadService } from './api';
import { MockLeadService } from './mock';
import type { LeadService } from './types';

export * from './types';
export { buildLeadPayload, EXPERT_ADVICE_EMAIL, leadMessage } from './payload';
export { MockLeadService, type MockOutcome } from './mock';
export { ApiLeadService } from './api';

/** The service for a configuration (src/config/leads.ts), chosen by config, not code edits. */
export function createLeadService(
  config: { service: LeadServiceKind; apiBaseUrl: string } = LEADS,
  appEnv: 'development' | 'staging' | 'production' = env.appEnv,
): LeadService {
  return config.service === 'api'
    ? new ApiLeadService(config.apiBaseUrl)
    : new MockLeadService({ appEnv });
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
