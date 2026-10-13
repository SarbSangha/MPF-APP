import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { DarkTheme, DefaultTheme, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { I18nextProvider } from 'react-i18next';

import { QueryProvider } from '@/api/QueryProvider';
import { ToastProvider } from '@/components/ui';
import { i18n } from '@/lib/i18n';
import { ThemeProvider, fontFamily, useTheme } from '@/theme';

/** Keeps React Navigation's own colours (transitions, cards) in step with our tokens. */
function NavigationTheme({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  const navigationTheme = useMemo(() => {
    const base = theme.scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: theme.colors.primary,
        background: theme.colors.background,
        card: theme.colors.surface,
        text: theme.colors.text,
        border: theme.colors.border,
      },
      fonts: {
        ...base.fonts,
        regular: { fontFamily: fontFamily.regular, fontWeight: '400' as const },
        medium: { fontFamily: fontFamily.medium, fontWeight: '500' as const },
        bold: { fontFamily: fontFamily.semibold, fontWeight: '600' as const },
        heavy: { fontFamily: fontFamily.bold, fontWeight: '700' as const },
      },
    };
  }, [theme]);

  return <NavigationThemeProvider value={navigationTheme}>{children}</NavigationThemeProvider>;
}

/**
 * Every global provider, in dependency order:
 * gestures → safe areas → keyboard → translations → theme → navigation theme → server data → sheets → toasts.
 */
export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        {/* Keyboard position for <Screen keyboard> (forms): see components/ui/Screen.tsx */}
        <KeyboardProvider>
          <I18nextProvider i18n={i18n}>
            <ThemeProvider>
              <NavigationTheme>
                <QueryProvider>
                  <BottomSheetModalProvider>
                    <ToastProvider>
                      {/* Light status-bar icons: every screen starts with the deep-green header */}
                      <StatusBar style="light" />
                      {children}
                    </ToastProvider>
                  </BottomSheetModalProvider>
                </QueryProvider>
              </NavigationTheme>
            </ThemeProvider>
          </I18nextProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
