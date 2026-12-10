import { LEADS } from '@/config/leads';

import {
  ApiLeadService,
  ApiOtp,
  buildContactLeadPayload,
  buildAccountDeletionPayload,
  buildLeadPayload,
  createLeadService,
  EXPERT_ADVICE_EMAIL,
  leadMessage,
  LeadError,
  MockLeadService,
  type LeadInput,
  type LeadProject,
} from '..';
import { WriteBlockedError } from '../../write-guard';

const project: LeadProject = {
  id: 42,
  slug: 'ace-hanei',
  name: 'ACE Hanei',
  city: 'Noida',
  locality: 'Sector 12',
  builder: 'ACE',
};
const context = {
  webUrl: 'https://www.mypropertyfact.in',
  platform: 'android',
  appVersion: '1.0.0',
};
const enquiry: LeadInput = {
  kind: 'enquiry',
  name: ' Ravi Kumar ',
  phone: '+91 98110 22233',
  email: 'Ravi.Kumar@Gmail.com',
  message: 'Evening calls please',
  purpose: 'site-visit',
  plan: '3 BHK',
  project,
};

describe('lead payload (website enquiry/post fields)', () => {
  it('enquiry: website fields, purpose and plan in the message, minimal metadata', () => {
    const payload = buildLeadPayload(enquiry, context);
    expect(payload).toMatchObject({
      id: 0,
      name: 'Ravi Kumar',
      email: 'ravi.kumar@gmail.com',
      phone: '9811022233',
      message: 'Purpose: Book a Site Visit. Floor plan: 3 BHK. Evening calls please',
      userLocation: '',
      enquiryFrom: 'ACE Hanei',
      projectLink: 'https://www.mypropertyfact.in/ace-hanei',
      pageName: 'Project Detail',
      propertyId: 42,
    });
    const metadata = JSON.parse(payload.metadataJson);
    expect(metadata).toEqual({
      source: 'app',
      platform: 'android',
      appVersion: '1.0.0',
      page: 'Project Detail',
      projectLink: 'https://www.mypropertyfact.in/ace-hanei',
      property: {
        property_name: 'ACE Hanei',
        project: 'ACE Hanei',
        builder: 'ACE',
        city: 'Noida',
        locality: 'Sector 12',
      },
    });
    // No GPS, IP, device fingerprint or browsing history (client question 21)
    expect(Object.keys(metadata)).not.toEqual(expect.arrayContaining(['geo', 'device', 'journey']));
  });

  it('expert advice: the website modal body (placeholder name and email, WhatsApp number)', () => {
    const payload = buildLeadPayload(
      { ...enquiry, kind: 'expert-advice', name: '', email: '' },
      context,
    );
    expect(payload).toMatchObject({
      name: 'Expert Advice',
      email: EXPERT_ADVICE_EMAIL,
      phone: '9811022233',
      whatsapp: '9811022233',
      status: 'PENDING',
      enquiryFrom: 'Expert Property Advice - ACE Hanei',
      pageName: 'Project Detail - Expert Property Advice',
      message:
        'Verified mobile enquiry for expert property advice on ACE Hanei. User opted to continue on WhatsApp.',
    });
  });

  it('general enquiry without a project', () => {
    const payload = buildLeadPayload({ ...enquiry, project: undefined, plan: undefined }, context);
    expect(payload).toMatchObject({
      enquiryFrom: 'Home Page',
      pageName: 'Home',
      projectLink: 'https://www.mypropertyfact.in',
    });
    expect(payload).not.toHaveProperty('propertyId');
  });

  it('an owner / broker listing: named, linked to its website page, no project id for the CRM', () => {
    const payload = buildLeadPayload(
      {
        ...enquiry,
        plan: undefined,
        project: {
          id: 0,
          slug: 'properties/2-bhk-apartment-in-noida-177',
          name: '2 BHK Apartment in Noida',
          city: 'Noida',
          locality: 'Sector 16',
          builder: null,
        },
      },
      context,
    );
    expect(payload).toMatchObject({
      enquiryFrom: '2 BHK Apartment in Noida',
      projectLink: 'https://www.mypropertyfact.in/properties/2-bhk-apartment-in-noida-177',
    });
    expect(payload).not.toHaveProperty('propertyId');
  });

  it('account deletion request: says what to delete, reaches the team as an app lead', () => {
    const payload = buildAccountDeletionPayload(
      { phone: '+91 98110 22233', name: 'Asha Rao', email: 'asha@gmail.com', userType: 'OWNER' },
      context,
    );
    expect(payload).toMatchObject({
      name: 'Asha Rao',
      email: 'asha@gmail.com',
      phone: '9811022233',
      enquiryFrom: 'App - Account deletion request',
      pageName: 'Delete account',
    });
    expect(payload.message).toMatch(
      /delete the owner \/ broker account \(Asha Rao, asha@gmail.com, \+91 9811022233, OWNER\)/,
    );
  });

  it('message without purpose or plan is just the message', () => {
    expect(leadMessage({ message: '  Hi  ' })).toBe('Hi');
    expect(leadMessage({ message: '', purpose: 'brochure' })).toBe('Purpose: Ask For a Brochure.');
  });

  it('refuses an invalid phone', () => {
    expect(() => buildLeadPayload({ ...enquiry, phone: '12345' }, context)).toThrow();
  });
});

describe('Call / WhatsApp lead (verified number, user decision 3 Dec 2026)', () => {
  const project = {
    id: 7,
    slug: 'ace-hanei',
    name: 'ACE Hanei',
    city: 'Noida',
    locality: 'Sector 12',
    builder: 'ACE',
  };

  it('a phone-only lead like the website’s Expert Advice, naming the channel and project', () => {
    const payload = buildContactLeadPayload('call', '+91 98110 22233', project, context);
    expect(payload).toMatchObject({
      name: 'App Call',
      email: EXPERT_ADVICE_EMAIL,
      phone: '9811022233',
      enquiryFrom: 'App Call - ACE Hanei',
      projectLink: 'https://www.mypropertyfact.in/ace-hanei',
      pageName: 'Project Detail',
      propertyId: 7,
      status: 'PENDING',
    });
    expect(payload.whatsapp).toBeUndefined();
    expect(JSON.parse(payload.metadataJson)).toMatchObject({
      source: 'app',
      property: { project: 'ACE Hanei', city: 'Noida' },
    });
  });

  it('WhatsApp carries the number as the WhatsApp contact; without a project it’s a Home lead', () => {
    const payload = buildContactLeadPayload('whatsapp', '9811022233', undefined, context);
    expect(payload).toMatchObject({
      name: 'App WhatsApp',
      whatsapp: '9811022233',
      enquiryFrom: 'App WhatsApp - My Property Fact',
      pageName: 'Home',
      projectLink: 'https://www.mypropertyfact.in',
    });
  });
});

describe('MockLeadService', () => {
  let clock = 1_000_000;
  const make = (appEnv: 'development' | 'staging' | 'production' = 'development') =>
    new MockLeadService({ appEnv, now: () => clock, sleep: async () => {}, latencyMs: 0 });

  beforeEach(() => {
    clock = 1_000_000;
  });

  it('OTP: send, wrong code, right code, then submit with the token', async () => {
    const service = make();
    await service.sendOtp('9811022233');
    await expect(service.verifyOtp('9811022233', '0000')).rejects.toMatchObject({
      kind: 'invalid-code',
    });
    const { token } = await service.verifyOtp('9811022233', LEADS.mockOtpCode);
    const result = await service.submit(buildLeadPayload(enquiry, context), token);
    expect(result.reference).toBe('MOCK-1');
    expect(service.submitted).toHaveLength(1);
  });

  it('website rules: resend cooldown, expiry, too many attempts', async () => {
    const service = make();
    await service.sendOtp('9811022233');
    await expect(service.sendOtp('9811022233')).rejects.toMatchObject({
      kind: 'resend-too-soon',
      retryAfterSeconds: LEADS.otpResendSeconds,
    });
    clock += LEADS.otpTtlSeconds * 1000 + 1;
    await expect(service.verifyOtp('9811022233', LEADS.mockOtpCode)).rejects.toMatchObject({
      kind: 'expired-code',
    });

    await service.sendOtp('9811022233');
    for (let i = 0; i < LEADS.otpMaxAttempts; i += 1) {
      await expect(service.verifyOtp('9811022233', '1111')).rejects.toMatchObject({
        kind: 'invalid-code',
      });
    }
    await expect(service.verifyOtp('9811022233', LEADS.mockOtpCode)).rejects.toMatchObject({
      kind: 'too-many-attempts',
    });
  });

  it('submit needs a verified token and simulates failures once', async () => {
    const service = make();
    const payload = buildLeadPayload(enquiry, context);
    await expect(service.submit(payload, 'forged')).rejects.toMatchObject({ kind: 'validation' });

    await service.sendOtp('9811022233');
    const { token } = await service.verifyOtp('9811022233', LEADS.mockOtpCode);
    service.nextOutcome = 'offline';
    await expect(service.submit(payload, token)).rejects.toMatchObject({ kind: 'network' });
    service.nextOutcome = 'server-error';
    await expect(service.submit(payload, token)).rejects.toMatchObject({ kind: 'server' });
    // Retrying with the same token works after a failure
    await expect(service.submit(payload, token)).resolves.toEqual({ reference: 'MOCK-1' });
  });

  it('the test code can never verify or submit in a production build', async () => {
    const production = make('production');
    // Even if a code record existed (it can't: sendOtp refuses), verify and submit refuse
    (production as unknown as { otps: Map<string, unknown> }).otps.set('9811022233', {
      expiresAt: Number.MAX_SAFE_INTEGER,
      attempts: 0,
      lastSentAt: 0,
    });
    await expect(production.verifyOtp('9811022233', LEADS.mockOtpCode)).rejects.toMatchObject({
      kind: 'not-configured',
    });
    await expect(
      production.submit(buildLeadPayload(enquiry, context), 'mock-9811022233-1'),
    ).rejects.toMatchObject({ kind: 'not-configured' });
    expect(production.submitted).toHaveLength(0);
  });

  it('never works in a production build: no fixed code there', async () => {
    await expect(make('production').sendOtp('9811022233')).rejects.toMatchObject({
      kind: 'not-configured',
    });
  });
});

describe('ApiLeadService (stub until the backend exists)', () => {
  it('refuses every call before sending anything', async () => {
    const service = new ApiLeadService('https://apis.mypropertyfact.in/api/v1/app/leads/');
    // With the shipped config (mock service) the write guard itself refuses
    await expect(service.sendOtp('9811022233')).rejects.toBeInstanceOf(WriteBlockedError);
    await expect(service.verifyOtp('9811022233', '1234')).rejects.toBeInstanceOf(WriteBlockedError);
  });
});

describe('website OTP (off in this development/test build)', () => {
  it('the app uses mock codes and the guard refuses the website routes before any request', async () => {
    expect(LEADS.otp).toBe('mock');
    expect(createLeadService().otpSource).toBe('mock');
    const fetch = jest.fn();
    await expect(
      new ApiOtp(LEADS.websiteOtpBaseUrl, fetch).send('9811022233'),
    ).rejects.toBeInstanceOf(WriteBlockedError);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('createLeadService (selected by config)', () => {
  it('mock by default, api when configured', () => {
    expect(createLeadService().kind).toBe('mock');
    expect(createLeadService({ service: 'mock', apiBaseUrl: '' }, 'staging')).toBeInstanceOf(
      MockLeadService,
    );
    expect(
      createLeadService({ service: 'api', apiBaseUrl: 'https://x/' }, 'staging'),
    ).toBeInstanceOf(ApiLeadService);
  });

  it('LeadError carries its kind', () => {
    const error = new LeadError('resend-too-soon', 'wait', 12);
    expect(error).toMatchObject({ kind: 'resend-too-soon', retryAfterSeconds: 12 });
  });
});
