import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export type ToastKind = 'success' | 'error' | 'info';

export interface ToastOptions {
  message: string;
  kind?: ToastKind;
  /** e.g. { label: 'Undo', onPress } */
  action?: { label: string; onPress: () => void };
  durationMs?: number;
}

interface ToastState extends ToastOptions {
  id: number;
}

const ToastContext = createContext<((options: ToastOptions) => void) | null>(null);

const ICONS: Record<ToastKind, IconName> = {
  success: 'checkmark-circle',
  error: 'alert-circle',
  info: 'information-circle',
};

/**
 * Short confirmations ("Enquiry sent", "Saved"). One at a time, above the tab bar, announced to
 * screen readers. Errors that need a decision use ErrorState instead.
 */
export function ToastProvider({
  children,
  bottomOffset = 72,
}: {
  children: React.ReactNode;
  /** Distance above the bottom inset (tab bar height) */
  bottomOffset?: number;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ToastState | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((options: ToastOptions) => {
    if (timer.current) clearTimeout(timer.current);
    const next = { ...options, id: Date.now() };
    setToast(next);
    AccessibilityInfo.announceForAccessibility(options.message);
    timer.current = setTimeout(() => setToast(null), options.durationMs ?? 4000);
  }, []);

  const value = useMemo(() => show, [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast ? (
        <Animated.View
          key={toast.id}
          entering={FadeInDown.duration(theme.motion.duration.base)}
          exiting={FadeOutDown.duration(theme.motion.duration.fast)}
          pointerEvents="box-none"
          style={[
            styles.wrap,
            {
              bottom: insets.bottom + bottomOffset,
              paddingHorizontal: theme.spacing.lg,
            },
          ]}
        >
          <View
            accessibilityRole="alert"
            style={[
              styles.toast,
              theme.elevation.floating,
              {
                backgroundColor:
                  theme.scheme === 'dark' ? theme.colors.surfaceAlt : theme.colors.text,
                borderRadius: theme.radius.md,
                padding: theme.spacing.md,
                gap: theme.spacing.sm,
                maxWidth: theme.layout.maxContentWidth,
              },
            ]}
          >
            <Icon
              name={ICONS[toast.kind ?? 'info']}
              size={20}
              color={theme.scheme === 'dark' ? 'text' : 'textInverse'}
            />
            <Text
              variant="label"
              color={theme.scheme === 'dark' ? 'text' : 'textInverse'}
              style={styles.flex}
            >
              {toast.message}
            </Text>
            {toast.action ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  toast.action?.onPress();
                  setToast(null);
                }}
                hitSlop={12}
              >
                <Text variant="button" color={theme.scheme === 'dark' ? 'primary' : 'accent'}>
                  {toast.action.label}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const show = useContext(ToastContext);
  if (!show) throw new Error('useToast must be used inside <ToastProvider>');
  return show;
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  toast: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  flex: { flex: 1 },
});
