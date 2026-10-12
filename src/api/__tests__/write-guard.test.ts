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
