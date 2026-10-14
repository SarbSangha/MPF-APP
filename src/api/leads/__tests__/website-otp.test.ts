import { LEADS } from '@/config/leads';
import { parseOtpTestNumbers } from '@/lib/env';

import {
  createLeadService,
  isLeadError,
  LeadError,
  MockLeadService,
  WebsiteOtpLeadService,
} from '..';
import { WriteBlockedError } from '../../write-guard';
import { ApiOtp } from '../website-otp';

// The website-OTP setting switched on for this file only; the shipped config keeps it off.
// (The guard is loaded by jest.setup before any jest.mock here, so change the live config.)
beforeEach(() => {
  jest.replaceProperty(LEADS, 'otp', 'website');
  jest.replaceProperty(LEADS, 'websiteOtpBaseUrl', 'https://mypropertyfact.in');
});
afterEach(() => jest.restoreAllMocks());

const BASE = 'https://mypropertyfact.in';
const SEND = `${BASE}/api/lead/send-otp`;
const VERIFY = `${BASE}/api/lead/verify-otp`;

/** A fetch that answers like the website's route (bodies copied from app/api/lead/*). */
function website(status: number, body: unknown) {
  return jest.fn<Promise<Response>, Parameters<typeof fetch>>(() =>
    Promise.resolve(new Response(JSON.stringify(body), { status })),
  );
}

const outcome = (promise: Promise<unknown>) =>
  promise.then(
    () => 'ok',
    (error: unknown) => (isLeadError(error) ? error.kind : String(error)),
  );

describe('ApiOtp (the website lead OTP routes)', () => {
  it('sends the phone as the website does: POST JSON, 10 digits, no cookies or secrets', async () => {
    const fetch = website(200, { success: true, message: 'OTP sent successfully' });
    await new ApiOtp(BASE, fetch).send('+91 98110 22233');
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe(SEND);
    expect(init).toMatchObject({
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      redirect: 'error',
    });
    expect(JSON.parse(String(init?.body))).toEqual({ phone: '9811022233' });
    expect(init).not.toHaveProperty('credentials');
  });

  it('verifies with { phone, otp }', async () => {
    const fetch = website(200, { success: true, message: 'OTP verified' });
    await new ApiOtp(`${BASE}/`, fetch).verify('9811022233', ' 1234 ');
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe(VERIFY);
    expect(JSON.parse(String(init?.body))).toEqual({ phone: '9811022233', otp: '1234' });
  });

  it.each([
    [400, 'Phone number must start with 6, 7, 8, or 9', 'validation'],
    [429, 'Please wait 12s before requesting another OTP', 'resend-too-soon'],
    [503, 'OTP service is temporarily unavailable. Please try again later.', 'server'],
    [500, 'Could not send OTP. Please try again.', 'server'],
  ])('send: %i "%s" → %s', async (status, message, kind) => {
    const otp = new ApiOtp(BASE, website(status, { success: false, message }));
    await expect(outcome(otp.send('9811022233'))).resolves.toBe(kind);
  });

  it('send: the wait comes from the website message', async () => {
    const otp = new ApiOtp(
      BASE,
      website(429, { success: false, message: 'Please wait 12s before requesting another OTP' }),
    );
    await expect(otp.send('9811022233')).rejects.toMatchObject({ retryAfterSeconds: 12 });
  });

  it.each([
    ['OTP expired or not sent. Please request a new code.', 'expired-code'],
    ['OTP has expired. Please request a new code.', 'expired-code'],
    ['Too many incorrect attempts. Please request a new OTP.', 'too-many-attempts'],
    ['Invalid OTP. Please check and try again.', 'invalid-code'],
    ['Please enter the OTP', 'validation'],
  ])('verify: 400 "%s" → %s', async (message, kind) => {
    const otp = new ApiOtp(BASE, website(400, { success: false, message }));
    await expect(outcome(otp.verify('9811022233', '1111'))).resolves.toBe(kind);
  });

  it('a 200 without success: true is not a success', async () => {
    const otp = new ApiOtp(BASE, website(200, { message: 'hello' }));
    await expect(outcome(otp.send('9811022233'))).resolves.toBe('server');
  });

  it('no connection → network', async () => {
    const otp = new ApiOtp(
      BASE,
      jest.fn(() => Promise.reject(new TypeError('Network failed'))),
    );
    await expect(outcome(otp.send('9811022233'))).resolves.toBe('network');
  });

  it('a redirected response is refused', async () => {
    const response = new Response(JSON.stringify({ success: true }), { status: 200 });
    Object.defineProperty(response, 'redirected', { value: true });
    const otp = new ApiOtp(
      BASE,
      jest.fn(() => Promise.resolve(response)),
    );
    await expect(outcome(otp.send('9811022233'))).resolves.toBe('server');
  });

  it('the www host (it redirects) is not covered by the allowance', async () => {
    const fetch = website(200, { success: true });
    await expect(
      new ApiOtp('https://www.mypropertyfact.in', fetch).send('9811022233'),
    ).rejects.toBeInstanceOf(WriteBlockedError);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('WebsiteOtpLeadService (website codes, mock enquiry)', () => {
  const build = (fetch: typeof globalThis.fetch, appEnv: 'staging' | 'production' = 'staging') => {
    const mock = new MockLeadService({ appEnv, sleep: () => Promise.resolve() });
    return { mock, service: new WebsiteOtpLeadService(new ApiOtp(BASE, fetch), mock, appEnv) };
  };

  it('is chosen by config and still submits to the mock', () => {
    const service = createLeadService(
      { service: 'mock', apiBaseUrl: '', otp: 'website', websiteOtpBaseUrl: BASE },
      'staging',
    );
    expect(service).toBeInstanceOf(WebsiteOtpLeadService);
    expect(service.kind).toBe('mock');
    expect(service.otpSource).toBe('website');
  });

  it('a verified phone can submit; the enquiry stays on the device', async () => {
    const fetch = website(200, { success: true });
    const { mock, service } = build(fetch);
    await service.sendOtp('9811022233');
    const { token } = await service.verifyOtp('9811022233', '1234');
    const submit = jest.spyOn(mock, 'submit').mockResolvedValue({ reference: 'MOCK-1' });
    await service.submit({} as never, token);
    expect(submit).toHaveBeenCalledWith({}, token);
    // Only the two OTP calls left the device
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([SEND, VERIFY]);
  });

  it('checks the phone before calling the website', async () => {
    const fetch = website(200, { success: true });
    const { service } = build(fetch);
    await expect(service.sendOtp('12345')).rejects.toBeInstanceOf(LeadError);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('production: no SMS for an enquiry the mock cannot take', async () => {
    const fetch = website(200, { success: true });
    const { service } = build(fetch, 'production');
    await expect(outcome(service.sendOtp('9811022233'))).resolves.toBe('not-configured');
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('per build variant and test numbers', () => {
  const ALLOWED = '9811022233';

  it('website codes only in staging; development and production use the mock', () => {
    expect(LEADS.otpByEnv).toEqual({ development: 'mock', staging: 'website', production: 'mock' });
  });

  it('staging: a number outside OTP_TEST_NUMBERS gets the test-build message and no SMS', async () => {
    const fetch = website(200, { success: true });
    const mock = new MockLeadService({ appEnv: 'staging', sleep: () => Promise.resolve() });
    const service = new WebsiteOtpLeadService(new ApiOtp(BASE, fetch), mock, 'staging', [ALLOWED]);
    await expect(service.sendOtp('9822033344')).rejects.toMatchObject({
      kind: 'not-configured',
      message: 'Test build: OTP disabled for this number. No SMS was sent.',
    });
    expect(fetch).not.toHaveBeenCalled();
    await service.sendOtp('+91 98110 22233');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('staging with no test numbers configured sends nothing', async () => {
    const service = createLeadService(
      { service: 'mock', apiBaseUrl: '', otp: 'website', websiteOtpBaseUrl: BASE },
      'staging',
      [],
    );
    const fetch = jest.spyOn(globalThis, 'fetch');
    await expect(outcome(service.sendOtp(ALLOWED))).resolves.toBe('not-configured');
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('parseOtpTestNumbers', () => {
  it('reads 10-digit numbers, comma or space separated, +91 allowed; drops the rest', () => {
    expect(parseOtpTestNumbers('+91 98110 22233')).toEqual([]);
    expect(parseOtpTestNumbers('+919811022233, 9822033344 123')).toEqual([
      '9811022233',
      '9822033344',
    ]);
    expect(parseOtpTestNumbers(undefined)).toEqual([]);
    expect(parseOtpTestNumbers('')).toEqual([]);
  });
});
