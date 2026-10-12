import { act, render, waitFor, type RenderOptions } from '@testing-library/react-native';
import { QueryClient } from '@tanstack/react-query';
import { I18nextProvider } from 'react-i18next';

import { initI18n } from '@/lib/i18n';
import { ThemeProvider, type ColorScheme } from '@/theme';

const i18n = initI18n('en');

/**
 * Renders with the app's theme and translations, like inside AppProviders. Uses RNTL's
 * `wrapper`, so `rerender` keeps the providers.
 */
export function renderWithProviders(
  ui: React.ReactElement,
  { scheme = 'light', ...options }: RenderOptions & { scheme?: ColorScheme } = {},
) {
  function Providers({ children }: { children: React.ReactNode }) {
    return (
      <I18nextProvider i18n={i18n}>
        <ThemeProvider forceScheme={scheme}>{children}</ThemeProvider>
      </I18nextProvider>
    );
  }
  return render(ui, { wrapper: Providers, ...options });
}

/**
 * Query client for tests: no retries (errors show immediately) and no garbage-collection timers
 * (gcTime: Infinity), so Jest workers exit cleanly.
 */
export function createTestQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
}

export * from '@testing-library/react-native';

/**
 * Waits until no request is running *and* none starts on the next render (dependent queries are
 * enabled only after the first ones finish), so nothing updates after the test ends.
 */
export async function settleQueries(client: QueryClient) {
  for (let round = 0; round < 5; round += 1) {
    await waitFor(() => expect(client.isFetching()).toBe(0));
    // A short pause inside act also lets list virtualisation timers (FlatList batches) run
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 60));
    });
    if (client.isFetching() === 0) return;
  }
}

/** Simulates the device going offline / online (expo-network mock in jest.setup.ts). */
export function setDeviceOffline(offline: boolean) {
  const network = jest.requireMock<{
    __setNetworkState: (state: { isConnected: boolean; isInternetReachable: boolean }) => void;
  }>('expo-network');
  act(() => {
    network.__setNetworkState({ isConnected: !offline, isInternetReachable: !offline });
  });
}
