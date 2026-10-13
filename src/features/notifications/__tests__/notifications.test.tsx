import {
  getPushPermission,
  notificationThatOpenedApp,
  onNotificationOpened,
  openNotificationSettings,
  requestPushPermission,
  type ReceivedNotification,
} from '@/lib/push';
import { useAuthStore } from '@/stores/auth-store';
import { usePushStore } from '@/stores/push-sync';
import { act, fireEvent, renderWithProviders, screen, waitFor } from '@/test-utils/render';

import { NotificationsScreen } from '../NotificationsScreen';
import { PushBridge } from '../PushBridge';

jest.mock('@/lib/push', () => ({
  ...jest.requireActual('@/lib/push'),
  setupPush: jest.fn(() => Promise.resolve()),
  getPushPermission: jest.fn(),
  requestPushPermission: jest.fn(),
  getPushToken: jest.fn(() => Promise.resolve(null)),
  onNotificationReceived: jest.fn(() => jest.fn()),
  onNotificationOpened: jest.fn(() => jest.fn()),
  notificationThatOpenedApp: jest.fn(() => null),
  openNotificationSettings: jest.fn(),
}));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: () => true,
  },
}));

const permission = getPushPermission as jest.Mock;
const request = requestPushPermission as jest.Mock;
const item = (id: string, over: Partial<ReceivedNotification> = {}): ReceivedNotification => ({
  id,
  title: 'Price update: ACE Hanei',
  body: 'Now from ₹ 1.9 Cr',
  route: '/project/ace-hanei',
  topic: 'priceUpdates',
  receivedAt: new Date(2026, 9, 13).getTime(),
  ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockPush.mockReset();
  permission.mockResolvedValue({ status: 'granted', canAskAgain: true });
  request.mockResolvedValue({ status: 'granted', canAskAgain: true });
  act(() => {
    usePushStore.setState({
      inbox: [],
      promptSeen: false,
      promptRequested: false,
      registeredToken: null,
    });
    useAuthStore.setState({ status: 'signedOut', user: null });
  });
});

describe('notifications screen', () => {
  it('empty state when nothing has arrived', async () => {
    renderWithProviders(<NotificationsScreen />);
    expect(await screen.findByText('No notifications yet')).toBeOnTheScreen();
    expect(screen.queryByTestId('push-permission')).toBeNull();
  });

  it('lists received notifications; tapping one opens its screen', async () => {
    act(() =>
      usePushStore.setState({
        inbox: [
          item('a'),
          item('b', { title: 'Reply', route: '/my-enquiries', topic: 'enquiryUpdates' }),
        ],
      }),
    );
    renderWithProviders(<NotificationsScreen />);
    expect(await screen.findByText('Price update: ACE Hanei')).toBeOnTheScreen();
    expect(screen.getByText('Price updates · 13 Oct 2026')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('notification-1'));
    expect(mockPush).toHaveBeenCalledWith('/my-enquiries');
    fireEvent.press(screen.getByLabelText('Notification settings'));
    expect(mockPush).toHaveBeenCalledWith('/settings');
  });

  it('notifications not decided yet: offers to turn them on (system prompt)', async () => {
    permission.mockResolvedValue({ status: 'undetermined', canAskAgain: true });
    renderWithProviders(<NotificationsScreen />);
    fireEvent.press(await screen.findByTestId('push-permission-action'));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    expect(openNotificationSettings).not.toHaveBeenCalled();
  });

  it('refused for good: explains and opens the phone’s Settings instead of asking again', async () => {
    permission.mockResolvedValue({ status: 'denied', canAskAgain: false });
    renderWithProviders(<NotificationsScreen />);
    expect(
      await screen.findByText(
        'Notifications are turned off for this app. Turn them on in your phone’s Settings.',
      ),
    ).toBeOnTheScreen();
    fireEvent.press(screen.getByText('Open Settings'));
    expect(openNotificationSettings).toHaveBeenCalledTimes(1);
    expect(request).not.toHaveBeenCalled();
  });
});

describe('push bridge', () => {
  it('a tapped notification opens its screen and is kept in the list', () => {
    renderWithProviders(<PushBridge />);
    const opened = (onNotificationOpened as jest.Mock).mock.calls[0]![0] as (
      item: ReceivedNotification,
    ) => void;
    act(() => opened(item('tap', { route: '/blog/some-post' })));
    expect(mockPush).toHaveBeenCalledWith('/blog/some-post');
    expect(usePushStore.getState().inbox.map((entry) => entry.id)).toEqual(['tap']);
  });

  it('the notification that launched the app opens its screen', async () => {
    (notificationThatOpenedApp as jest.Mock).mockReturnValueOnce(item('launch'));
    renderWithProviders(<PushBridge />);
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/project/ace-hanei'));
  });

  it('asks in the app’s own words first; "Not now" never shows the system prompt', () => {
    renderWithProviders(<PushBridge />);
    act(() => usePushStore.setState({ promptRequested: true }));
    expect(screen.getByText('Get updates on your projects?')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('push-prompt-cancel'));
    expect(request).not.toHaveBeenCalled();
  });

  it('"Turn on notifications" shows the system prompt and is not asked again', async () => {
    renderWithProviders(<PushBridge />);
    act(() => usePushStore.setState({ promptRequested: true }));
    fireEvent.press(screen.getByTestId('push-prompt-confirm'));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    expect(usePushStore.getState()).toMatchObject({ promptSeen: true, promptRequested: false });
  });
});
