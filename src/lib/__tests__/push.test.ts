import * as Notifications from 'expo-notifications';

import {
  ApiPushRegistrationService,
  createPushRegistrationService,
  MockPushRegistrationService,
} from '@/api/push';
import type { KeyValueStorage } from '@/api/mock-backend';
import { WriteBlockedError } from '@/api/write-guard';
import { PUSH } from '@/config/push';
import {
  answerPushPrompt,
  registerForPush,
  setPushRegistrationService,
  suggestPushPermission,
  unregisterFromPush,
  usePushStore,
} from '@/stores/push-sync';
import { useSettingsStore } from '@/stores/settings-store';

import {
  getPushPermission,
  notificationThatOpenedApp,
  setupPush,
  showLocalNotification,
} from '../push';
import { routeFromPushData, topicFromPushData } from '../push-link';

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { version: '1.0.0', extra: { eas: { projectId: 'test-project' } } } },
}));

const N = Notifications as jest.Mocked<typeof Notifications>;
const granted = { granted: true, canAskAgain: true, status: 'granted' } as never;
const undetermined = { granted: false, canAskAgain: true, status: 'undetermined' } as never;
const blocked = { granted: false, canAskAgain: false, status: 'denied' } as never;

function memory(): KeyValueStorage {
  const data = new Map<string, string>();
  return {
    getString: (key) => data.get(key),
    set: (key, value) => void data.set(key, value),
    remove: (key) => void data.delete(key),
  };
}

let mock: MockPushRegistrationService;
beforeEach(() => {
  jest.clearAllMocks();
  N.getPermissionsAsync.mockResolvedValue(undetermined);
  N.requestPermissionsAsync.mockResolvedValue(blocked);
  N.getExpoPushTokenAsync.mockRejectedValue(new Error('no FCM'));
  mock = new MockPushRegistrationService({ appEnv: 'development', storage: memory() });
  setPushRegistrationService(mock);
  usePushStore.setState({
    inbox: [],
    promptSeen: false,
    promptRequested: false,
    registeredToken: null,
  });
  useSettingsStore.setState({
    notifications: { newProjects: true, priceUpdates: true, enquiryUpdates: false, offers: true },
  });
});
afterAll(() => setPushRegistrationService(null));

describe('where a notification opens', () => {
  it('website URLs go through the deep-link map', () => {
    expect(routeFromPushData({ url: 'https://www.mypropertyfact.in/ace-hanei' })).toBe(
      '/project/ace-hanei',
    );
    expect(routeFromPushData({ url: 'https://www.mypropertyfact.in/city/noida' })).toBe(
      '/city/noida',
    );
    expect(routeFromPushData({ url: 'https://mypropertyfact.in/blog/some-post' })).toBe(
      '/blog/some-post',
    );
    expect(routeFromPushData({ link: 'https://www.mypropertyfact.in/blog' })).toBe('/blog');
  });

  it('known app paths open directly', () => {
    expect(routeFromPushData({ url: '/my-enquiries' })).toBe('/my-enquiries');
    expect(routeFromPushData({ url: '/project/ace-hanei' })).toBe('/project/ace-hanei');
    expect(routeFromPushData({ url: ' /saved ' })).toBe('/saved');
  });

  it('anything unknown or unsafe opens the notifications list', () => {
    for (const url of [
      undefined,
      '',
      42,
      'https://evil.example/ace-hanei',
      'http://www.mypropertyfact.in/ace-hanei',
      'https://www.mypropertyfact.in.evil.example/x',
      '//evil.example',
      '/delete-account',
      '/dev/crash-test',
      'javascript:alert(1)',
    ]) {
      expect(routeFromPushData({ url })).toBe('/notifications');
    }
    expect(routeFromPushData(null)).toBe('/notifications');
  });

  it('reads the notification kind, defaulting to new projects', () => {
    expect(topicFromPushData({ topic: 'enquiryUpdates' })).toBe('enquiryUpdates');
    expect(topicFromPushData({ topic: 'nonsense' })).toBe('newProjects');
    expect(topicFromPushData(undefined)).toBe('newProjects');
  });
});

describe('device layer', () => {
  it('maps the system permission', async () => {
    expect(await getPushPermission()).toEqual({ status: 'undetermined', canAskAgain: true });
    N.getPermissionsAsync.mockResolvedValue(blocked);
    expect(await getPushPermission()).toEqual({ status: 'denied', canAskAgain: false });
    N.getPermissionsAsync.mockResolvedValue(granted);
    expect((await getPushPermission()).status).toBe('granted');
  });

  it('local notifications carry the same data as a server push and use the topic’s channel', async () => {
    await showLocalNotification({
      title: 'Price update',
      body: 'Tap to open',
      url: 'https://www.mypropertyfact.in/ace-hanei',
      topic: 'priceUpdates',
    });
    expect(N.scheduleNotificationAsync).toHaveBeenCalledWith({
      content: {
        title: 'Price update',
        body: 'Tap to open',
        data: { url: 'https://www.mypropertyfact.in/ace-hanei', topic: 'priceUpdates' },
      },
      trigger: { channelId: 'priceUpdates' },
    });
  });

  it('the notification that launched the app resolves to its screen', () => {
    expect(notificationThatOpenedApp()).toBeNull();
    N.getLastNotificationResponse.mockReturnValue({
      notification: {
        date: 5,
        request: {
          identifier: 'n1',
          content: {
            title: 'T',
            body: 'B',
            data: { url: '/my-enquiries', topic: 'enquiryUpdates' },
          },
        },
      },
    } as never);
    expect(notificationThatOpenedApp()).toEqual({
      id: 'n1',
      title: 'T',
      body: 'B',
      route: '/my-enquiries',
      topic: 'enquiryUpdates',
      receivedAt: 5,
    });
  });

  it('a kind turned off in Settings is not shown while the app is open', async () => {
    await setupPush((topic) => useSettingsStore.getState().notifications[topic]);
    const handler = N.setNotificationHandler.mock.calls[0]![0]!;
    const show = (topic: string) =>
      handler.handleNotification({ request: { content: { data: { topic } } } } as never);
    expect(await show('priceUpdates')).toMatchObject({
      shouldShowBanner: true,
      shouldShowList: true,
    });
    expect(await show('enquiryUpdates')).toMatchObject({
      shouldShowBanner: false,
      shouldShowList: false,
    });
  });
});

describe('asking for permission', () => {
  it('a meaningful moment requests the app’s own question, once', async () => {
    await suggestPushPermission();
    expect(usePushStore.getState().promptRequested).toBe(true);
    // The system prompt has not been shown yet
    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();

    await answerPushPrompt(false, null);
    expect(usePushStore.getState()).toMatchObject({ promptSeen: true, promptRequested: false });
    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
    await suggestPushPermission();
    expect(usePushStore.getState().promptRequested).toBe(false);
  });

  it('is not suggested when the system already decided', async () => {
    N.getPermissionsAsync.mockResolvedValue(blocked);
    await suggestPushPermission();
    expect(usePushStore.getState().promptRequested).toBe(false);
  });

  it('yes → system prompt → registration with the account and the enabled kinds', async () => {
    N.requestPermissionsAsync.mockResolvedValue(granted);
    N.getPermissionsAsync.mockResolvedValue(granted);
    N.getExpoPushTokenAsync.mockResolvedValue({ data: 'ExponentPushToken[abc]' } as never);
    const result = await answerPushPrompt(true, 'user-1');
    expect(result?.status).toBe('granted');
    expect(mock.registrations()).toEqual({
      'ExponentPushToken[abc]': {
        token: 'ExponentPushToken[abc]',
        platform: expect.stringMatching(/android|ios/),
        userId: 'user-1',
        topics: ['newProjects', 'priceUpdates', 'offers'],
      },
    });
    expect(usePushStore.getState().registeredToken).toBe('ExponentPushToken[abc]');
  });

  it('refused: nothing is registered', async () => {
    const result = await answerPushPrompt(true, 'user-1');
    expect(result).toEqual({ status: 'denied', canAskAgain: false });
    expect(mock.registrations()).toEqual({});
  });
});

describe('registration', () => {
  beforeEach(() => {
    N.getPermissionsAsync.mockResolvedValue(granted);
    N.getExpoPushTokenAsync.mockResolvedValue({ data: 'ExponentPushToken[abc]' } as never);
  });

  it('needs permission and a token (no FCM credentials = nothing to register)', async () => {
    N.getExpoPushTokenAsync.mockRejectedValue(new Error('no FCM'));
    expect(await registerForPush(null)).toBe(false);
    N.getExpoPushTokenAsync.mockResolvedValue({ data: 'ExponentPushToken[abc]' } as never);
    N.getPermissionsAsync.mockResolvedValue(undetermined);
    expect(await registerForPush(null)).toBe(false);
    expect(mock.registrations()).toEqual({});
  });

  it('re-registering replaces the entry (guest → signed in, changed preferences)', async () => {
    expect(await registerForPush(null)).toBe(true);
    expect(mock.registrations()['ExponentPushToken[abc]']!.userId).toBeNull();
    useSettingsStore.getState().setNotification('offers', false);
    await registerForPush('user-1');
    expect(Object.keys(mock.registrations())).toHaveLength(1);
    expect(mock.registrations()['ExponentPushToken[abc]']).toMatchObject({
      userId: 'user-1',
      topics: ['newProjects', 'priceUpdates'],
    });
  });

  it('unregister removes it (logout, account deletion)', async () => {
    await registerForPush('user-1');
    await unregisterFromPush();
    expect(mock.registrations()).toEqual({});
    expect(usePushStore.getState().registeredToken).toBeNull();
    // Nothing to remove: no call, no error
    await expect(unregisterFromPush()).resolves.toBeUndefined();
  });

  it('a failing service does not throw into the app', async () => {
    jest.spyOn(mock, 'register').mockRejectedValueOnce(new Error('offline'));
    expect(await registerForPush(null)).toBe(false);
  });
});

describe('services', () => {
  it('is the mock by config', () => {
    expect(PUSH.service).toBe('mock');
    expect(createPushRegistrationService({ service: 'mock', apiBaseUrl: '' }, 'staging').kind).toBe(
      'mock',
    );
    expect(createPushRegistrationService({ service: 'api', apiBaseUrl: 'https://x/' }).kind).toBe(
      'api',
    );
  });

  it('the mock can never be used in a production build', async () => {
    const production = new MockPushRegistrationService({ appEnv: 'production', storage: memory() });
    await expect(
      production.register({ token: 't', platform: 'android', userId: null, topics: [] }),
    ).rejects.toMatchObject({ kind: 'not-configured' });
    await expect(production.unregister('t')).rejects.toMatchObject({ kind: 'not-configured' });
  });

  it('the API stub sends nothing', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch');
    const api = new ApiPushRegistrationService('https://apis.mypropertyfact.in/api/v1/app/');
    await expect(
      api.register({ token: 't', platform: 'android', userId: null, topics: [] }),
    ).rejects.toBeInstanceOf(WriteBlockedError);
    await expect(api.unregister('t')).rejects.toBeInstanceOf(WriteBlockedError);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('the inbox keeps the newest 50, one entry per notification', () => {
    for (let i = 0; i < 55; i += 1) {
      usePushStore.getState().addToInbox({
        id: `n${i}`,
        title: 't',
        body: '',
        route: '/notifications',
        topic: 'offers',
        receivedAt: i,
      });
    }
    usePushStore.getState().addToInbox({
      id: 'n54',
      title: 'again',
      body: '',
      route: '/notifications',
      topic: 'offers',
      receivedAt: 99,
    });
    const { inbox } = usePushStore.getState();
    expect(inbox).toHaveLength(50);
    expect(inbox[0]).toMatchObject({ id: 'n54', title: 'again' });
  });
});
