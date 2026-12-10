import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import { FEATURES } from '@/config/features';
import { PushBridge } from '@/features/notifications/PushBridge';
import { AnalyticsBridge } from '@/features/shell/AnalyticsBridge';
import { AppProviders } from '@/features/shell/AppProviders';
import { useAppFonts } from '@/features/shell/fonts';
import { RootErrorBoundary } from '@/features/shell/RootErrorBoundary';
import { WelcomeGate } from '@/features/shell/WelcomeGate';
import { initCrashReporting, wrapRoot } from '@/lib/crash-reporting';
import { installWriteGuard } from '@/api/write-guard';
import { initI18n } from '@/lib/i18n';
import { perf } from '@/lib/perf';
import { setAnalyticsEnabledCheck } from '@/lib/analytics';
import { restoreSession } from '@/stores/auth-store';
import { useSettingsStore } from '@/stores/settings-store';

perf.mark('js_start');
// Before anything can send a request: no writes to the live API (src/api/write-guard.ts)
installWriteGuard();

// Before the first render: crash reporting catches start-up errors; strings are ready.
initCrashReporting();
initI18n();
void SplashScreen.preventAutoHideAsync();
// Settings → Share usage statistics
setAnalyticsEnabledCheck(() => useSettingsStore.getState().analyticsEnabled);
// Who is signed in (from secure storage; no network)
void restoreSession();

export const ErrorBoundary = RootErrorBoundary;

/** Deep links open on top of the tabs, so Back always has somewhere to go. */
export const unstable_settings = { anchor: '(tabs)' };

function RootLayout() {
  const fontsReady = useAppFonts();

  useEffect(() => {
    if (!fontsReady) return;
    perf.mark('fonts_ready');
    void SplashScreen.hideAsync();
  }, [fontsReady]);

  if (!fontsReady) return null;

  return (
    <AppProviders>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="enquiry" options={{ presentation: 'modal' }} />
        <Stack.Screen name="login" options={{ presentation: 'modal' }} />
        <Stack.Screen name="verify-phone" options={{ presentation: 'modal' }} />
        <Stack.Screen name="welcome" options={{ animation: 'fade', gestureEnabled: false }} />
      </Stack>
      <WelcomeGate />
      {FEATURES.push ? <PushBridge /> : null}
      <AnalyticsBridge />
    </AppProviders>
  );
}

export default wrapRoot(RootLayout);
