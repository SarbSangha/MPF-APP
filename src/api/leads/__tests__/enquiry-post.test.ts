import { LEADS } from '@/config/leads';

import {
  assertWriteAllowed,
  enquiryPostUrl,
  WriteBlockedError,
  type WriteContext,
} from '../../write-guard';
import {
  buildLeadPayload,
  createLeadService,
  isLeadError,
  LeadError,
  WebsiteOtpLeadService,
} from '..';
import { EnquiryPostSubmitter } from '../enquiry-post';
import { ApiOtp } from '../website-otp';

const API = 'https://apis.mypropertyfact.in/api/v1/';
const ENQUIRY = `${API}enquiry/post`;
const SITE = 'https://mypropertyfact.in';

const payload = buildLeadPayload(
  {
    kind: 'enquiry',
    name: 'Ravi Kumar',
    phone: '9811022233',
    email: 'ravi.kumar@gmail.com',
    message: 'Evening calls please',
    purpose: 'site-visit',
  },
  { webUrl: 'https://www.mypropertyfact.in', platform: 'android', appVersion: '1.0.0' },
);

/** A fetch that answers like the API (bodies as the website reads them) */
function api(status: number, body: unknown) {
  return jest.fn<Promise<Response>, Parameters<typeof fetch>>(() =>
    Promise.resolve(new Response(JSON.stringify(body), { status })),
  );
}

const outcome = (promise: Promise<unknown>) =>
  promise.then(
    () => 'ok',
    (error: unknown) => (isLeadError(error) ? error.kind : String(error)),
  );

afterEach(() => jest.restoreAllMocks());

describe('real enquiries', () => {
  it('are on in staging and production (approved 1 Dec 2026), never in development', () => {
    expect(LEADS.realEnquiriesByEnv).toEqual({
      development: false,
      staging: true,
      production: true,
    });
    // Jest runs as a development build
    expect(LEADS.realEnquiries).toBe(false);
  });

  it('the guard blocks enquiry/post before any request is made', async () => {
    const fetch = api(200, { isSuccess: 1 });
    await expect(new EnquiryPostSubmitter(API, fetch).submit(payload)).rejects.toBeInstanceOf(
      WriteBlockedError,
    );
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('write guard: the enquiry/post allowance', () => {
  const off: WriteContext = { service: 'mock', apiBaseUrl: '', appEnv: 'production' };
  const on: WriteContext = { ...off, realEnquiries: true, enquiryUrl: enquiryPostUrl(API) };

  it('allows exactly enquiry/post when real leads are on', () => {
    expect(() => assertWriteAllowed('POST', ENQUIRY, on)).not.toThrow();
    expect(() => assertWriteAllowed('POST', ENQUIRY, off)).toThrow(WriteBlockedError);
  });

  it.each([
    `${ENQUIRY}?x=1`,
    `${API}enquiry/post/`,
    `${API}enquiry/update`,
    `${API}user/property-listings`,
    'https://mypropertyfact.in/api/v1/enquiry/post',
  ])('still blocks %s', (url) => {
    expect(() => assertWriteAllowed('POST', url, on)).toThrow(WriteBlockedError);
  });

  it.each(['PUT', 'PATCH', 'DELETE'])('still blocks %s to enquiry/post', (method) => {
    expect(() => assertWriteAllowed(method, ENQUIRY, on)).toThrow(WriteBlockedError);
  });
});

describe('EnquiryPostSubmitter (switched on for these tests)', () => {
  beforeEach(() => jest.replaceProperty(LEADS, 'realEnquiries', true));

  it('posts the website enquiry body as JSON', async () => {
    const fetch = api(200, { isSuccess: 1, message: 'Enquiry saved' });
    await new EnquiryPostSubmitter(API, fetch).submit(payload);
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe(ENQUIRY);
    expect(init).toMatchObject({ method: 'POST', redirect: 'error' });
    expect(JSON.parse(String(init?.body))).toEqual(payload);
  });

  it.each([
    [200, { isSuccess: 0, message: 'Invalid phone' }, 'server'],
    [500, { message: 'Oops' }, 'server'],
    [200, 'not json', 'server'],
  ])('%i %j → %s', async (status, body, kind) => {
    await expect(
      outcome(new EnquiryPostSubmitter(API, api(status, body)).submit(payload)),
    ).resolves.toBe(kind);
  });

  it('no connection → network (the details stay saved for a retry)', async () => {
    const submitter = new EnquiryPostSubmitter(
      API,
      jest.fn(() => Promise.reject(new TypeError('x'))),
    );
    await expect(outcome(submitter.submit(payload))).resolves.toBe('network');
  });
});

describe('website OTP + real enquiry', () => {
  beforeEach(() => {
    jest.replaceProperty(LEADS, 'realEnquiries', true);
    jest.replaceProperty(LEADS, 'otp', 'website');
  });

  const build = (fetch: typeof globalThis.fetch) =>
    new WebsiteOtpLeadService(
      new ApiOtp(SITE, fetch),
      new EnquiryPostSubmitter(API, fetch),
      'production',
    );

  it('chosen by config; production allowed because the enquiry is real', () => {
    const service = createLeadService(
      { service: 'mock', apiBaseUrl: '', websiteOtpBaseUrl: SITE, realEnquiries: true },
      'production',
      [],
      API,
    );
    expect(service).toBeInstanceOf(WebsiteOtpLeadService);
    expect(service.kind).toBe('api');
  });

  it('send code → verify → one lead; the same verification cannot send a second', async () => {
    const fetch = jest.fn<Promise<Response>, Parameters<typeof globalThis.fetch>>((url) =>
      Promise.resolve(
        new Response(
          JSON.stringify(
            String(url).endsWith('enquiry/post') ? { isSuccess: 1 } : { success: true },
          ),
          { status: 200 },
        ),
      ),
    );
    const service = build(fetch);
    await service.sendOtp('9811022233');
    const { token } = await service.verifyOtp('9811022233', '1234');
    await service.submit(payload, token);
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      `${SITE}/api/lead/send-otp`,
      `${SITE}/api/lead/verify-otp`,
      ENQUIRY,
    ]);
    await expect(outcome(service.submit(payload, token))).resolves.toBe('validation');
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('a number this phone verified earlier: no new code, one lead per token (Call / WhatsApp)', async () => {
    const fetch = api(200, { isSuccess: 1 });
    const service = build(fetch);
    const { token } = service.tokenForVerifiedPhone('9811022233');
    await service.submit(payload, token);
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([ENQUIRY]);
    await expect(outcome(service.submit(payload, token))).resolves.toBe('validation');
    expect(() => service.tokenForVerifiedPhone('12345')).toThrow(LeadError);
  });

  it('staging: a Call / WhatsApp lead only from the test numbers', () => {
    const staging = new WebsiteOtpLeadService(
      new ApiOtp(SITE, api(200, {})),
      new EnquiryPostSubmitter(API, api(200, { isSuccess: 1 })),
      'staging',
      ['9811022233'],
    );
    expect(staging.tokenForVerifiedPhone('9811022233').token).toBeTruthy();
    expect(() => staging.tokenForVerifiedPhone('9876543210')).toThrow(LeadError);
  });

  it('without a verified phone nothing is posted', async () => {
    const fetch = api(200, { isSuccess: 1 });
    await expect(outcome(build(fetch).submit(payload, 'made-up'))).resolves.toBe('validation');
    expect(fetch).not.toHaveBeenCalled();
  });
});
