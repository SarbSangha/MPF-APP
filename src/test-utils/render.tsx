import { render, type RenderOptions } from '@testing-library/react-native';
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
