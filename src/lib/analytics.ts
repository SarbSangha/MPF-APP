import { logger } from './logger';

/**
 * Typed analytics events. Names mirror the website's GTM / Facebook Pixel events where one
 * exists, so app and web funnels can be compared. Add events here; never call an SDK directly.
 *
 * Never include personal data (name, phone, email) in event params.
 */
/** Which project-screen action set produced a click (src/config/contact.ts). */
type ActionsMode = 'direct' | 'website';

/** Lead events: where and why, never who (no name, phone or email). */
export interface LeadEventParams {
  kind: 'enquiry' | 'expert_advice';
  source: string;
  purpose?: string;
  projectSlug?: string;
  plan?: string;
  mode?: ActionsMode;
}

export type AnalyticsEvent =
  | { name: 'search'; params: { query: string; resultCount?: number } }
  | { name: 'filter_apply'; params: { filter: string; value: string } }
  | { name: 'view_item_list'; params: { listName: string; city?: string; resultCount?: number } }
  | { name: 'select_item'; params: { listName: string; projectSlug: string; index: number } }
  | { name: 'sort_change'; params: { sort: string } }
  | { name: 'city_change'; params: { city: string; source: string } }
  | { name: 'view_item'; params: { projectSlug: string; city?: string; builder?: string } }
  | { name: 'enquiry_start'; params: { projectSlug?: string; source: string } }
  | { name: 'enquiry_submit'; params: { projectSlug?: string; source: string } }
  | { name: 'call_click'; params: { projectSlug?: string; source?: string; mode?: ActionsMode } }
  | {
      name: 'whatsapp_click';
      params: { projectSlug?: string; source?: string; mode?: ActionsMode };
    }
  | {
      name: 'enquiry_open';
      params: { projectSlug?: string; source: string; mode?: ActionsMode; kind?: 'expert_advice' };
    }
  | { name: 'save_item'; params: { projectSlug: string; saved: boolean } }
  | { name: 'lead_form_open'; params: LeadEventParams }
  | { name: 'lead_otp_sent'; params: LeadEventParams }
  | { name: 'lead_otp_verified'; params: LeadEventParams }
  | { name: 'generate_lead'; params: LeadEventParams }
  | {
      name: 'lead_error';
      params: LeadEventParams & { stage: 'otp_send' | 'otp_verify' | 'submit'; error: string };
    }
  | {
      name: 'floorplan_price_request';
      params: { projectSlug: string; planType: string; mode?: ActionsMode };
    }
  | { name: 'share'; params: { contentType: 'project' | 'blog' | 'builder'; id: string } }
  | { name: 'brochure_request'; params: { projectSlug: string } }
  | { name: 'login'; params: { method: 'otp' } }
  | { name: 'sign_up'; params: { method: 'otp' } }
  | { name: 'listing_submit'; params: { listingType: string; subType: string; city: string } };

export interface AnalyticsProvider {
  track(event: AnalyticsEvent): void;
  screen(name: string, params?: Record<string, string>): void;
  setUserId(id: string | null): void;
}

/** Logs in development, does nothing in release builds. Firebase replaces it in Sprint 5. */
export const devLoggerProvider: AnalyticsProvider = {
  track: (event) => logger.debug('[analytics]', event.name, event.params),
  screen: (name, params) => logger.debug('[analytics] screen', name, params ?? {}),
  setUserId: (id) => logger.debug('[analytics] user', id),
};

let provider: AnalyticsProvider = devLoggerProvider;

/**
 * TODO(sprint-5): Firebase Analytics + Meta SDK providers, behind user consent (DPDP Act,
 * App Tracking Transparency on iOS).
 */
export function setAnalyticsProvider(next: AnalyticsProvider) {
  provider = next;
}

let enabled: () => boolean = () => true;

/** The Settings opt-out: when this returns false, nothing reaches the provider. */
export function setAnalyticsEnabledCheck(check: () => boolean) {
  enabled = check;
}

export const analytics = {
  track: (event: AnalyticsEvent) => {
    if (enabled()) provider.track(event);
  },
  screen: (name: string, params?: Record<string, string>) => {
    if (enabled()) provider.screen(name, params);
  },
  setUserId: (id: string | null) => {
    if (enabled()) provider.setUserId(id);
  },
};
