import appConfig, { WEB_HOSTS as APP_CONFIG_HOSTS } from '../../../app.config';
import { LEADS } from '../leads';
import { WEB_HOSTS, WEB_ORIGIN } from '../web';

describe('website hosts', () => {
  it('writes go to the canonical host (www answers with a 301)', () => {
    expect(WEB_ORIGIN).toBe('https://mypropertyfact.in');
    expect(LEADS.websiteOtpBaseUrl).toBe(WEB_ORIGIN);
  });

  it('app links open from both hosts, and app.config matches src/config/web.ts', () => {
    expect([...APP_CONFIG_HOSTS].sort()).toEqual([...WEB_HOSTS].sort());
    const config = appConfig({ config: {} } as Parameters<typeof appConfig>[0]);
    const hosts = config.android?.intentFilters?.flatMap((filter) =>
      [filter.data ?? []].flat().map((data) => data.host),
    );
    expect(hosts?.sort()).toEqual([...WEB_HOSTS].sort());
  });
});
