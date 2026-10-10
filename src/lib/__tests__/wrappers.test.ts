import * as Sentry from '@sentry/react-native';

import { ApiError } from '@/api/errors';
import { errorMessageKey } from '@/utils/error-message';

import { analytics, setAnalyticsProvider, type AnalyticsProvider } from '../analytics';
import { crashReporting, initCrashReporting } from '../crash-reporting';
import { noopPushService, push } from '../push';

jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  captureException: jest.fn(),
  setUser: jest.fn(),
  addBreadcrumb: jest.fn(),
  wrap: (component: unknown) => component,
}));

describe('crash reporting', () => {
  it('stays off without a DSN and never calls Sentry', () => {
    expect(initCrashReporting()).toBe(false);
    crashReporting.captureException(new Error('boom'));
    crashReporting.setUserId('u1');
    expect(Sentry.init).not.toHaveBeenCalled();
    expect(Sentry.captureException).not.toHaveBeenCalled();
    expect(crashReporting.enabled).toBe(false);
  });
});

describe('analytics', () => {
  it('forwards typed events to the active provider', () => {
    const provider: AnalyticsProvider = {
      track: jest.fn(),
      screen: jest.fn(),
      setUserId: jest.fn(),
    };
    setAnalyticsProvider(provider);
    analytics.track({ name: 'view_item', params: { projectSlug: 'ace-hanei', city: 'noida' } });
    analytics.screen('Home');
    expect(provider.track).toHaveBeenCalledWith({
      name: 'view_item',
      params: { projectSlug: 'ace-hanei', city: 'noida' },
    });
    expect(provider.screen).toHaveBeenCalledWith('Home', undefined);
  });
});

describe('push (no-op until Sprint 5)', () => {
  it('never asks for permission or returns a token', async () => {
    await expect(push.requestPermission()).resolves.toBe('unsupported');
    await expect(push.getDeviceToken()).resolves.toBeNull();
    const unsubscribe = noopPushService.onMessage(jest.fn());
    expect(unsubscribe).toEqual(expect.any(Function));
  });
});

describe('errorMessageKey', () => {
  it.each([
    [new ApiError({ kind: 'network', path: 'p', message: '' }), 'errors.network'],
    [new ApiError({ kind: 'timeout', path: 'p', message: '' }), 'errors.timeout'],
    [new ApiError({ kind: 'not-found', path: 'p', message: '' }), 'errors.notFound'],
    [new ApiError({ kind: 'http', status: 503, path: 'p', message: '' }), 'errors.server'],
    [new ApiError({ kind: 'validation', path: 'p', message: '' }), 'errors.unexpected'],
    [new Error('other'), 'errors.unexpected'],
  ])('maps %p to %p', (error, key) => {
    expect(errorMessageKey(error)).toBe(key);
  });
});
