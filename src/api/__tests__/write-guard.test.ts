import {
  assertWriteAllowed,
  installWriteGuard,
  isProtectedUrl,
  WriteBlockedError,
  type WriteContext,
} from '../write-guard';

const LIVE = 'https://apis.mypropertyfact.in/api/v1/';
const ready: WriteContext = {
  service: 'api',
  apiBaseUrl: 'https://apis.mypropertyfact.in/api/v1/app/leads/',
  appEnv: 'production',
};

describe('assertWriteAllowed', () => {
  it('always allows reads', () => {
    expect(() => assertWriteAllowed('GET', `${LIVE}projects/get/x`)).not.toThrow();
    expect(() => assertWriteAllowed('head', `${LIVE}x`)).not.toThrow();
  });

  it.each([
    ['the mock lead service (the default today)', { ...ready, service: 'mock' as const }],
    ['no backend lead endpoint', { ...ready, apiBaseUrl: '' }],
    ['a development build', { ...ready, appEnv: 'development' as const }],
  ])('blocks writes with %s', (_label, context) => {
    expect(() => assertWriteAllowed('POST', `${ready.apiBaseUrl}enquiries`, context)).toThrow(
      WriteBlockedError,
    );
  });

  it('blocks writes outside the configured lead endpoints, e.g. enquiry/post', () => {
    expect(() => assertWriteAllowed('POST', `${LIVE}enquiry/post`, ready)).toThrow(
      /only the configured/,
    );
  });

  it('allows a write only when every condition holds', () => {
    expect(() => assertWriteAllowed('POST', `${ready.apiBaseUrl}enquiries`, ready)).not.toThrow();
  });

  it('with the shipped configuration, every write is blocked', () => {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      expect(() => assertWriteAllowed(method, `${LIVE}enquiry/post`)).toThrow(WriteBlockedError);
    }
  });
});

describe('website lead OTP allowance', () => {
  const SITE = 'https://mypropertyfact.in';
  const SEND = `${SITE}/api/lead/send-otp`;
  const VERIFY = `${SITE}/api/lead/verify-otp`;
  const off: WriteContext = { service: 'mock', apiBaseUrl: '', appEnv: 'staging' };
  const on: WriteContext = { ...off, otp: 'website', websiteOtpBaseUrl: SITE };

  it('is off in the shipped configuration and when not set', () => {
    for (const url of [SEND, VERIFY]) {
      expect(() => assertWriteAllowed('POST', url)).toThrow(WriteBlockedError);
      expect(() => assertWriteAllowed('POST', url, off)).toThrow(WriteBlockedError);
      expect(() => assertWriteAllowed('POST', url, { ...off, websiteOtpBaseUrl: SITE })).toThrow(
        WriteBlockedError,
      );
    }
  });

  it('when switched on, allows POST to exactly the two OTP routes', () => {
    expect(() => assertWriteAllowed('POST', SEND, on)).not.toThrow();
    expect(() => assertWriteAllowed('post', VERIFY, on)).not.toThrow();
    expect(() =>
      assertWriteAllowed('POST', SEND, { ...on, websiteOtpBaseUrl: `${SITE}/` }),
    ).not.toThrow();
  });

  it.each([
    ['another website route', `${SITE}/api/auth/website/send-otp`],
    ['the broker OTP route', `${SITE}/api/broker/send-otp`],
    ['a query string', `${SEND}?x=1`],
    ['a trailing slash', `${SEND}/`],
    ['a path below it', `${SEND}/x`],
    ['the www host (it redirects)', 'https://www.mypropertyfact.in/api/lead/send-otp'],
    ['plain http', 'http://mypropertyfact.in/api/lead/send-otp'],
    ['the API enquiry endpoint', `${LIVE}enquiry/post`],
  ])('still blocks %s', (_label, url) => {
    expect(() => assertWriteAllowed('POST', url, on)).toThrow(WriteBlockedError);
  });

  it.each(['PUT', 'PATCH', 'DELETE'])('still blocks %s to the OTP routes', (method) => {
    expect(() => assertWriteAllowed(method, SEND, on)).toThrow(WriteBlockedError);
  });
});

describe('owner / broker allowance (user decision, 4 Dec 2026)', () => {
  const WEB = 'https://mypropertyfact.in';
  const owner: WriteContext = {
    service: 'mock',
    apiBaseUrl: '',
    appEnv: 'production',
    ownerAccounts: 'api',
    ownerApiUrl: LIVE,
    ownerWebOrigin: WEB,
  };
  const listings = `${LIVE}user/property-listings`;

  it.each([
    ['POST', `${WEB}/api/broker/send-otp`],
    ['POST', `${WEB}/api/broker/verify-otp`],
    ['POST', `${WEB}/api/broker/login-otp`],
    ['POST', listings],
    ['PUT', `${listings}/42`],
    ['PATCH', `${listings}/42`],
    ['DELETE', `${listings}/42`],
    ['PUT', `${LIVE}users/me`],
    ['PUT', `${LIVE}enquiry/update-status/77`],
  ])('allows %s %s', (method, url) => {
    expect(() => assertWriteAllowed(method, url, owner)).not.toThrow();
    expect(() => assertWriteAllowed(method, url, { ...owner, appEnv: 'staging' })).not.toThrow();
  });

  it.each([
    ['DELETE', listings],
    ['POST', `${listings}/42`],
    ['PUT', `${listings}/42/images`],
    ['DELETE', `${listings}/abc`],
    ['POST', `${WEB}/api/broker/send-otp?x=1`],
    ['POST', 'https://www.mypropertyfact.in/api/broker/send-otp'],
    ['POST', `${LIVE}app/auth/phone/send-otp`],
    ['PUT', `${LIVE}users/me/persona`],
    ['DELETE', `${LIVE}users/me`],
    ['POST', `${LIVE}users/me`],
    ['PUT', `${LIVE}enquiry/update-status/77/x`],
    ['PUT', `${LIVE}enquiry/update-status/`],
    ['POST', `${LIVE}enquiry/update-status/77`],
    ['POST', `${LIVE}public/properties/lead`],
    ['POST', `${LIVE}user/property-listings-admin`],
  ])('still refuses %s %s', (method, url) => {
    expect(() => assertWriteAllowed(method, url, owner)).toThrow(WriteBlockedError);
  });

  it('never in development builds, and not while owner accounts are the mock', () => {
    for (const context of [
      { ...owner, appEnv: 'development' as const },
      { ...owner, ownerAccounts: 'mock' as const },
    ]) {
      expect(() => assertWriteAllowed('POST', listings, context)).toThrow(WriteBlockedError);
      expect(() => assertWriteAllowed('POST', `${WEB}/api/broker/send-otp`, context)).toThrow(
        WriteBlockedError,
      );
    }
  });
});

describe('isProtectedUrl', () => {
  it.each([
    [`${LIVE}enquiry/post`, true],
    ['https://www.mypropertyfact.in/api/lead/send-otp', true],
    ['https://mypropertyfact.in/x', true],
    ['https://example.com/x', false],
    ['https://notmypropertyfact.in/x', false],
  ])('%s → %s', (url, expected) => {
    expect(isProtectedUrl(url, LIVE)).toBe(expected);
  });
});

describe('installWriteGuard (fetch)', () => {
  it('refuses a POST to the live API before any request is made', async () => {
    const sent = jest.fn(async () => ({ ok: true }) as Response);
    const target = { fetch: sent as unknown as typeof fetch };
    installWriteGuard(target);
    await expect(
      target.fetch(`${LIVE}enquiry/post`, { method: 'POST', body: '{}' }),
    ).rejects.toThrow(WriteBlockedError);
    expect(sent).not.toHaveBeenCalled();
  });

  it('lets reads and other hosts through', async () => {
    const sent = jest.fn(async () => ({ ok: true }) as Response);
    const target = { fetch: sent as unknown as typeof fetch };
    installWriteGuard(target);
    await target.fetch(`${LIVE}projects/get/ace-hanei`);
    await target.fetch('https://example.com/x', { method: 'POST' });
    expect(sent).toHaveBeenCalledTimes(2);
  });

  it('is installed on the global fetch for the whole test run (jest.setup.ts)', async () => {
    await expect(fetch(`${LIVE}enquiry/post`, { method: 'POST' })).rejects.toThrow(
      WriteBlockedError,
    );
  });
});
