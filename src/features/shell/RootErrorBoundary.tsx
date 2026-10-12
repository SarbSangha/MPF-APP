import type { ErrorBoundaryProps } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { I18nextProvider } from 'react-i18next';

import { queryPersister } from '@/api/query-client';
import { ErrorState, Text } from '@/components/ui';
import { crashReporting } from '@/lib/crash-reporting';
import { i18n } from '@/lib/i18n';
import { ThemeProvider, useTheme } from '@/theme';

function Fallback({ error, retry }: ErrorBoundaryProps) {
  const theme = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <Text variant="title2" align="center">
        {i18n.t('errors.unexpected')}
      </Text>
      <ErrorState
        error={error}
        onRetry={() => {
          // If saved data caused the crash, retrying with it would crash again: start clean
          void Promise.resolve(queryPersister.removeClient()).finally(() => void retry());
        }}
      />
    </View>
  );
}

/**
 * Last line of defence for render errors anywhere in the app (Expo Router error boundary).
 * Rendered in place of the root layout, so it brings its own providers. Reports to Sentry.
 */
export function RootErrorBoundary(props: ErrorBoundaryProps) {
  useEffect(() => {
    crashReporting.captureException(props.error, { boundary: 'root' });
  }, [props.error]);

  return (
    <SafeAreaProvider>
      <I18nextProvider i18n={i18n}>
        <ThemeProvider>
          <Fallback {...props} />
        </ThemeProvider>
      </I18nextProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center', padding: 24, gap: 8 },
});
