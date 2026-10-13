import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';

import { ToastProvider } from '@/components/ui';
import { APP_LINKS } from '@/config/app-links';
import { LICENCES } from '@/config/licences.generated';
import {
  analytics,
  setAnalyticsEnabledCheck,
  setAnalyticsProvider,
  devLoggerProvider,
} from '@/lib/analytics';
import { clearDownloadedData } from '@/lib/cache';
import { useAuthStore } from '@/stores/auth-store';
import { useRecentSearchStore } from '@/stores/recent-search-store';
import { useRecentViewedStore } from '@/stores/recent-viewed-store';
import { useSavedStore } from '@/stores/saved-store';
import { useSettingsStore } from '@/stores/settings-store';
import {
  act,
  createTestQueryClient,
  fireEvent,
  renderWithProviders,
  screen,
  waitFor,
} from '@/test-utils/render';
import { appStorage } from '@/lib/storage';

import { LicencesScreen } from '../LicencesScreen';
import { appVersionLabel, SettingsScreen } from '../SettingsScreen';

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { version: '1.0.0' }, nativeBuildVersion: '12' },
}));
jest.mock('@/lib/cache', () => ({ clearDownloadedData: jest.fn(() => Promise.resolve()) }));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: () => true,
  },
}));

let client: QueryClient;
const render = (ui: React.ReactElement) => {
  client = createTestQueryClient();
  return renderWithProviders(
    <QueryClientProvider client={client}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
};

beforeEach(() => {
  mockPush.mockReset();
  (clearDownloadedData as jest.Mock).mockClear();
  act(() => {
    useSettingsStore.setState({
      notifications: { newProjects: true, priceUpdates: true, enquiryUpdates: true, offers: true },
      analyticsEnabled: true,
    });
    useAuthStore.setState({ status: 'signedOut', user: null });
  });
});

describe('settings', () => {
  it('changes the theme and remembers the choice', () => {
    render(<SettingsScreen />);
    expect(screen.getByRole('radio', { name: 'Same as phone' })).toBeChecked();
    fireEvent.press(screen.getByRole('radio', { name: 'Dark' }));
    // Remembered for the next launch
    expect(appStorage.getAllKeys().some((key) => appStorage.getString(key) === 'dark')).toBe(true);
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();
    fireEvent.press(screen.getByRole('radio', { name: 'Same as phone' }));
    expect(screen.getByRole('radio', { name: 'Same as phone' })).toBeChecked();
    expect(appStorage.getAllKeys().some((key) => appStorage.getString(key) === 'dark')).toBe(false);
  });

  it('turns each notification kind on and off', () => {
    render(<SettingsScreen />);
    const offers = screen.getByTestId('settings-notify-offers');
    expect(offers).toBeChecked();
    fireEvent.press(offers);
    expect(useSettingsStore.getState().notifications).toEqual({
      newProjects: true,
      priceUpdates: true,
      enquiryUpdates: true,
      offers: false,
    });
    expect(screen.getByTestId('settings-notify-offers')).not.toBeChecked();
    expect(screen.getByRole('switch', { name: 'Price updates' })).toBeChecked();
  });

  it('the usage-statistics switch stops analytics events', () => {
    const track = jest.fn();
    setAnalyticsProvider({ track, screen: jest.fn(), setUserId: jest.fn() });
    setAnalyticsEnabledCheck(() => useSettingsStore.getState().analyticsEnabled);
    render(<SettingsScreen />);
    analytics.track({ name: 'search', params: { query: 'noida' } });
    expect(track).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByTestId('settings-analytics'));
    expect(useSettingsStore.getState().analyticsEnabled).toBe(false);
    analytics.track({ name: 'search', params: { query: 'noida' } });
    analytics.screen('Home');
    expect(track).toHaveBeenCalledTimes(1);
    setAnalyticsProvider(devLoggerProvider);
    setAnalyticsEnabledCheck(() => true);
  });

  it('clears search history only after confirming, and keeps saved projects', () => {
    act(() => {
      useRecentSearchStore.setState({ terms: ['noida'] } as never);
      useRecentViewedStore.setState({ projects: [{ slug: 'a' } as never] });
      useSavedStore.setState({ projects: [{ slug: 'a', savedAt: 1 } as never] });
    });
    render(<SettingsScreen />);
    fireEvent.press(screen.getByTestId('settings-clear-history'));
    expect(useRecentSearchStore.getState().terms).toEqual(['noida']);
    fireEvent.press(screen.getByTestId('clear-history-confirm'));
    expect(useRecentSearchStore.getState().terms).toEqual([]);
    expect(useRecentViewedStore.getState().projects).toEqual([]);
    expect(useSavedStore.getState().projects).toHaveLength(1);
    expect(screen.getByText('Search history cleared')).toBeOnTheScreen();
    act(() => useSavedStore.setState({ projects: [] }));
  });

  it('clears downloaded data (photos and cached server data)', async () => {
    render(<SettingsScreen />);
    const clear = jest.spyOn(client, 'clear');
    fireEvent.press(screen.getByTestId('settings-clear-cache'));
    await waitFor(() => expect(screen.getByText('Downloaded data cleared')).toBeOnTheScreen());
    expect(clearDownloadedData).toHaveBeenCalledTimes(1);
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it('links to the policy, contact and licences; shows the version', () => {
    render(<SettingsScreen />);
    fireEvent.press(screen.getByTestId('settings-privacy'));
    expect(mockPush).toHaveBeenCalledWith('/privacy');
    fireEvent.press(screen.getByTestId('settings-contact'));
    expect(mockPush).toHaveBeenCalledWith('/contact');
    fireEvent.press(screen.getByTestId('settings-licences'));
    expect(mockPush).toHaveBeenCalledWith('/licences');
    expect(appVersionLabel()).toBe('1.0.0 (12)');
    expect(screen.getByLabelText('Version, 1.0.0 (12)')).toBeOnTheScreen();
  });

  it('hides what is not ready: terms, rate the app, language', () => {
    render(<SettingsScreen />);
    // Client question 23 (no terms page) and the unpublished store listing
    expect(APP_LINKS.termsEnabled).toBe(false);
    expect(screen.queryByTestId('settings-terms')).toBeNull();
    expect(screen.queryByTestId('settings-rate')).toBeNull();
    expect(screen.queryByText(/Language|Hindi/)).toBeNull();
  });

  it('delete account appears only when signed in', () => {
    render(<SettingsScreen />);
    expect(screen.queryByTestId('settings-delete')).toBeNull();
    act(() =>
      useAuthStore.setState({
        status: 'signedIn',
        user: { id: 'u', phone: '9811022233', name: '', email: '' },
      }),
    );
    fireEvent.press(screen.getByTestId('settings-delete'));
    expect(mockPush).toHaveBeenCalledWith('/delete-account');
  });
});

describe('licences', () => {
  it('lists every shipped package with its version and licence', () => {
    render(<LicencesScreen />);
    expect(LICENCES.length).toBeGreaterThan(30);
    expect(
      screen.getByText(`This app is built with ${LICENCES.length} open-source packages.`),
    ).toBeOnTheScreen();
    const reactNative = LICENCES.find((item) => item.name === 'react-native')!;
    expect(
      screen.getByLabelText(`react-native, ${reactNative.version}, ${reactNative.licence}`),
    ).toBeOnTheScreen();
    expect(LICENCES.every((item) => item.licence && item.url.startsWith('http'))).toBe(true);
  });

  it('the generated list matches package.json', () => {
    const pkg = jest.requireActual<{ dependencies: Record<string, string> }>(
      '../../../../package.json',
    );
    expect(LICENCES.map((item) => item.name).sort()).toEqual(Object.keys(pkg.dependencies).sort());
  });
});
