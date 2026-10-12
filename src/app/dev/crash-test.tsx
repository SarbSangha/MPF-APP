import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, Header, Screen, Text } from '@/components/ui';
import { crashReporting } from '@/lib/crash-reporting';
import { env } from '@/lib/env';
import { useTheme } from '@/theme';

/**
 * Sends a test error to crash reporting, to confirm a build is wired to Sentry (staging:
 * mypropertyfact-staging://dev/crash-test). Not available in production builds.
 */
export default function CrashTestRoute() {
  const theme = useTheme();
  const [sent, setSent] = useState<string | null>(null);
  if (env.appEnv === 'production') return <Redirect href="/" />;
  return (
    <Screen header={<Header title="Crash reporting test" onBack={() => router.back()} />}>
      <View style={{ gap: theme.spacing.lg, paddingTop: theme.spacing.lg }}>
        <Text variant="body">
          Environment: {env.appEnv}. Sentry DSN configured: {env.sentryDsn ? 'yes' : 'no'}.
        </Text>
        <Button
          label="Send test error"
          testID="crash-test-send"
          onPress={() => {
            const id = `MPF test error ${new Date().toISOString()}`;
            crashReporting.captureException(new Error(id), { test: true, appEnv: env.appEnv });
            setSent(id);
          }}
        />
        {sent ? (
          <Text variant="label" color="textMuted" testID="crash-test-sent">
            Sent “{sent}”. Look for it in Sentry (or in the device log when no DSN is set).
          </Text>
        ) : null}
      </View>
    </Screen>
  );
}
