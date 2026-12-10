import { ANALYTICS } from '@/config/analytics';
import { screenName } from '@/features/shell/AnalyticsBridge';

import {
  analytics,
  debugProvider,
  debugSink,
  findPersonalData,
  setAnalyticsEnabledCheck,
  setAnalyticsProvider,
  type AnalyticsEvent,
} from '../analytics';

const lead = { kind: 'enquiry', source: 'project_sticky', projectSlug: 'ace-hanei' } as const;

/**
 * One realistic example of every event in the catalogue. The `satisfies` clause makes this fail
 * to compile when an event is added to AnalyticsEvent without an example here.
 */
const EXAMPLES = {
  search: { name: 'search', params: { query: '3 bhk noida', resultCount: 12 } },
  filter_apply: { name: 'filter_apply', params: { filter: 'budget', value: '1-2cr' } },
  view_item_list: { name: 'view_item_list', params: { listName: 'all', city: 'noida' } },
  select_item: {
    name: 'select_item',
    params: { listName: 'all', projectSlug: 'ace-153', index: 0 },
  },
  sort_change: { name: 'sort_change', params: { sort: 'price-high' } },
  city_change: { name: 'city_change', params: { city: 'noida', source: 'home' } },
  view_item: { name: 'view_item', params: { projectSlug: 'ace-hanei', city: 'Noida' } },
  enquiry_start: { name: 'enquiry_start', params: { source: 'home' } },
  enquiry_submit: { name: 'enquiry_submit', params: { source: 'home' } },
  call_click: { name: 'call_click', params: { projectSlug: 'ace-hanei', mode: 'direct' } },
  whatsapp_click: { name: 'whatsapp_click', params: { source: 'contact' } },
  enquiry_open: { name: 'enquiry_open', params: { source: 'project_sticky', mode: 'direct' } },
  save_item: { name: 'save_item', params: { projectSlug: 'ace-hanei', saved: true } },
  lead_form_open: { name: 'lead_form_open', params: lead },
  lead_otp_sent: { name: 'lead_otp_sent', params: lead },
  lead_otp_verified: { name: 'lead_otp_verified', params: lead },
  generate_lead: { name: 'generate_lead', params: { ...lead, purpose: 'site-visit' } },
  lead_error: { name: 'lead_error', params: { ...lead, stage: 'submit', error: 'network' } },
  floorplan_price_request: {
    name: 'floorplan_price_request',
    params: { projectSlug: 'ace-hanei', planType: '3 BHK' },
  },
  share: { name: 'share', params: { contentType: 'blog', id: 'some-post' } },
  brochure_request: { name: 'brochure_request', params: { projectSlug: 'ace-hanei' } },
  login: { name: 'login', params: { method: 'otp' } },
  sign_up: { name: 'sign_up', params: { method: 'otp' } },
  post_property_submit: {
    name: 'post_property_submit',
    params: { listingType: 'Residential', subType: 'Apartment', city: 'Noida', photoCount: 3 },
  },
  calculator_use: { name: 'calculator_use', params: { calculator: 'emi', source: 'project' } },
  locate_score: {
    name: 'locate_score',
    params: { city: 'Noida', locality: 'Sector 150', grade: 'D' },
  },
  tool_open: { name: 'tool_open', params: { tool: 'locate-score', source: 'home' } },
  contact_lead: {
    name: 'contact_lead',
    params: { channel: 'call', projectSlug: 'ace-hanei', result: 'sent' },
  },
  phone_verify: { name: 'phone_verify', params: { step: 'verified', reason: 'welcome' } },
  video_start: { name: 'video_start', params: { videoId: 'eden', source: 'home' } },
  notification_open: { name: 'notification_open', params: { topic: 'priceUpdates' } },
  delete_account: { name: 'delete_account', params: {} },
} satisfies { [Name in AnalyticsEvent['name']]: Extract<AnalyticsEvent, { name: Name }> };

beforeEach(() => {
  debugSink.clear();
  setAnalyticsProvider(debugProvider);
  setAnalyticsEnabledCheck(() => true);
});

describe('event catalogue', () => {
  it('no event carries personal data', () => {
    for (const event of Object.values(EXAMPLES)) {
      expect([event.name, findPersonalData(event.params)]).toEqual([event.name, null]);
      for (const key of Object.keys(event.params)) {
        // (listName is the id of a list, e.g. "home_featured": not a person's name)
        expect(key).not.toMatch(/^(first|last|full|user)?_?name$|phone|mobile|email|address/i);
      }
    }
  });

  it('every event reaches the sink exactly as written', () => {
    for (const event of Object.values(EXAMPLES)) analytics.track(event);
    const names = debugSink.entries.map((entry) => (entry.type === 'event' ? entry.name : ''));
    expect(names).toEqual(Object.keys(EXAMPLES));
  });

  it('the provider is the debug sink until Firebase is configured', () => {
    expect(ANALYTICS.provider).toBe('debug');
  });
});

describe('personal data guard', () => {
  it('recognises keys and values that are personal data', () => {
    expect(findPersonalData({ phone: 'x' })).toBe('key "phone"');
    expect(findPersonalData({ Email: 'x' })).toBe('key "Email"');
    expect(findPersonalData({ note: 'call 98110 22233 please' })).toBe('value of "note"');
    expect(findPersonalData({ note: '+91-9811022233' })).toBe('value of "note"');
    expect(findPersonalData({ note: 'asha.rao@gmail.com' })).toBe('value of "note"');
  });

  it('leaves ordinary values alone', () => {
    for (const value of [
      'ace-153',
      'sector-150-noida',
      '12500000',
      '1-2cr',
      '3 BHK',
      'priceUpdates',
      '2026-10-13',
      '201310',
    ]) {
      expect(findPersonalData({ value })).toBeNull();
    }
    expect(findPersonalData({ index: 9811022233, saved: true })).toBeNull();
  });

  it('an event with personal data is dropped, not sent', () => {
    analytics.track({ name: 'city_change', params: { city: 'call 9811022233', source: 'home' } });
    analytics.track({
      name: 'enquiry_start',
      params: { source: 'home', email: 'a@b.co' } as never,
    });
    expect(debugSink.entries).toEqual([]);
  });

  it('a phone number or email typed into search is redacted', () => {
    analytics.track({ name: 'search', params: { query: '9811022233', resultCount: 0 } });
    analytics.track({ name: 'search', params: { query: 'asha.rao@gmail.com' } });
    analytics.track({ name: 'search', params: { query: 'godrej woods' } });
    expect(debugSink.entries.map((entry) => entry.type === 'event' && entry.params)).toEqual([
      { query: '[redacted]', resultCount: 0 },
      { query: '[redacted]' },
      { query: 'godrej woods' },
    ]);
  });

  it('the user id is the account id, never a phone number', () => {
    analytics.setUserId('mock-user-3');
    analytics.setUserId('9811022233');
    analytics.setUserId(null);
    expect(debugSink.entries).toEqual([
      expect.objectContaining({ type: 'user', id: 'mock-user-3' }),
      expect.objectContaining({ type: 'user', id: null }),
    ]);
  });
});

describe('screen views and opt-out', () => {
  it('a screen view is the route pattern, never the values in the URL', () => {
    expect(screenName(['(tabs)'])).toBe('/');
    expect(screenName(['(tabs)', 'saved'])).toBe('/saved');
    expect(screenName(['project', '[slug]'])).toBe('/project/[slug]');
    expect(screenName(['blog', '[slug]'])).toBe('/blog/[slug]');
    analytics.screen(screenName(['project', '[slug]']));
    expect(debugSink.entries[0]).toMatchObject({ type: 'screen', name: '/project/[slug]' });
  });

  it('nothing is recorded after opting out in Settings', () => {
    setAnalyticsEnabledCheck(() => false);
    analytics.track(EXAMPLES.view_item);
    analytics.screen('/saved');
    analytics.setUserId('mock-user-3');
    expect(debugSink.entries).toEqual([]);
  });

  it('the sink keeps the last 200 entries', () => {
    for (let i = 0; i < 205; i += 1) analytics.screen(`/screen-${i}`);
    expect(debugSink.entries).toHaveLength(200);
    expect(debugSink.entries.at(-1)).toMatchObject({ name: '/screen-204' });
  });
});
