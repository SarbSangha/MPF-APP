import { logger } from './logger';

/**
 * The app's analytics: one typed event catalogue (AnalyticsEvent, below), screen views, and a
 * provider chosen by config. Names follow GA4's recommended events where one exists (view_item,
 * select_item, generate_lead, login, sign_up, share, search), so app events sit next to the
 * website's in the same GA4 property once Firebase is connected. Add events here; never call an
 * SDK directly.
 *
 * Never put personal data (name, phone, email) in an event. Three things enforce it: the event
 * types have no such fields; `findPersonalData` drops any event whose keys or values look like
 * personal data before it reaches a provider; and a test runs every event through it.
 * Settings → "Share usage statistics" turns everything off.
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
  | {
      name: 'post_property_submit';
      params: { listingType: string; subType: string; city: string; photoCount: number };
    }
  | { name: 'calculator_use'; params: { calculator: 'emi' | 'eligibility'; source: string } }
  /** A Locate Score report shown (city and locality are places, not personal data) */
  | { name: 'locate_score'; params: { city: string; locality: string; grade: string } }
  /** The CRM lead for a Call / WhatsApp tap by a verified number (no personal data) */
  | {
      name: 'contact_lead';
      params: {
        channel: 'call' | 'whatsapp';
        projectSlug?: string;
        result: 'sent' | 'failed';
      };
    }
  /** The phone verification screen: shown, verified, or "Do it later" */
  | {
      name: 'phone_verify';
      params: { step: 'shown' | 'verified' | 'skipped'; reason: 'welcome' | 'call' | 'whatsapp' };
    }
  /** A tool opened from the Tools screen or Home */
  | { name: 'tool_open'; params: { tool: 'emi' | 'eligibility' | 'locate-score'; source: string } }
  /** An MPF social video opened (src/config/social.ts); GA4's video_start */
  | { name: 'video_start'; params: { videoId: string; source: string } }
  | { name: 'notification_open'; params: { topic: string } }
  | { name: 'delete_account'; params: Record<string, never> };

export interface AnalyticsProvider {
  track(event: AnalyticsEvent): void;
  /** `name` is the route pattern ("/project/[slug]"), never the URL with its values */
  screen(name: string, params?: Record<string, string>): void;
  setUserId(id: string | null): void;
}

/** One entry of the debug sink. */
export type DebugEntry =
  | { type: 'event'; name: AnalyticsEvent['name']; params: object; at: number }
  | { type: 'screen'; name: string; params: object; at: number }
  | { type: 'user'; id: string | null; at: number };

const DEBUG_LIMIT = 200;

/**
 * The debug sink: logs in development and keeps the last 200 entries in memory (for tests and
 * for checking what would be sent). Nothing leaves the phone. Used until Firebase is connected.
 */
export const debugSink = {
  entries: [] as DebugEntry[],
  clear() {
    this.entries.length = 0;
  },
};

function record(entry: DebugEntry) {
  debugSink.entries.push(entry);
  if (debugSink.entries.length > DEBUG_LIMIT) debugSink.entries.shift();
}

export const debugProvider: AnalyticsProvider = {
  track: (event) => {
    record({ type: 'event', name: event.name, params: event.params, at: Date.now() });
    logger.debug('[analytics]', event.name, event.params);
  },
  screen: (name, params) => {
    record({ type: 'screen', name, params: params ?? {}, at: Date.now() });
    logger.debug('[analytics] screen', name, params ?? {});
  },
  setUserId: (id) => {
    record({ type: 'user', id, at: Date.now() });
    logger.debug('[analytics] user', id);
  },
};

/** @deprecated the old name; use debugProvider */
export const devLoggerProvider = debugProvider;

let provider: AnalyticsProvider = debugProvider;

/**
 * Swap the provider (src/config/analytics.ts decides which). Firebase Analytics goes here once
 * the client's Firebase project exists (client question 30); nothing else changes.
 */
export function setAnalyticsProvider(next: AnalyticsProvider) {
  provider = next;
}

let enabled: () => boolean = () => true;

/** The Settings opt-out: when this returns false, nothing reaches the provider. */
export function setAnalyticsEnabledCheck(check: () => boolean) {
  enabled = check;
}

const PERSONAL_KEYS =
  /^(name|first_?name|last_?name|full_?name|phone|mobile|contact|email|e_?mail|address|otp|token|password)$/i;
const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]{2,}/;
/** Ten digits starting 6-9 (optionally +91 / 91 / 0 in front), allowing spaces and dashes */
const INDIAN_MOBILE = /(?:^|\D)(?:\+?91[\s-]?|0)?[6-9]\d(?:[\s-]?\d){8}(?!\d)/;

/**
 * Why these params must not be sent: a key that names personal data, or a value that looks like
 * an email address or an Indian mobile number. Null when they are clean.
 */
export function findPersonalData(params: object): string | null {
  for (const [key, value] of Object.entries(params)) {
    if (PERSONAL_KEYS.test(key)) return `key "${key}"`;
    if (typeof value === 'string' && (EMAIL.test(value) || INDIAN_MOBILE.test(value))) {
      return `value of "${key}"`;
    }
  }
  return null;
}

/** People type phone numbers and emails into search; the query is replaced before sending. */
function scrub(event: AnalyticsEvent): AnalyticsEvent {
  if (event.name === 'search' && findPersonalData({ query: event.params.query })) {
    return { ...event, params: { ...event.params, query: '[redacted]' } };
  }
  return event;
}

export const analytics = {
  track: (event: AnalyticsEvent) => {
    if (!enabled()) return;
    const safe = scrub(event);
    const found = findPersonalData(safe.params);
    if (found) {
      logger.warn(`[analytics] ${safe.name} dropped: personal data in ${found}`);
      return;
    }
    provider.track(safe);
  },
  screen: (name: string, params?: Record<string, string>) => {
    if (!enabled()) return;
    if (params && findPersonalData(params)) return;
    provider.screen(name, params);
  },
  /** The account id only: never a phone number or an email address */
  setUserId: (id: string | null) => {
    if (!enabled()) return;
    if (id && findPersonalData({ id })) return;
    provider.setUserId(id);
  },
};
