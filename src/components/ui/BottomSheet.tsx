import {
  BottomSheetBackdrop,
  BottomSheetFooter,
  BottomSheetModal,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
  type BottomSheetFooterProps,
} from '@gorhom/bottom-sheet';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

import { Button } from './Button';
import { Text } from './Text';

export interface BottomSheetHandle {
  present: () => void;
  dismiss: () => void;
}

export interface BottomSheetProps {
  title: string;
  children: React.ReactNode;
  /** Sticky button pinned to the bottom, e.g. "Show 159 projects" */
  footerAction?: { label: string; onPress: () => void; loading?: boolean };
  /** Small text action beside the title, e.g. "Clear all" */
  headerAction?: { label: string; onPress: () => void };
  onDismiss?: () => void;
}

/**
 * Bottom sheet for filters, sort and pickers (@gorhom/bottom-sheet modal). Sizes to its content,
 * scrolls when taller than the screen, closes on backdrop tap, swipe down or Android back.
 * Needs <BottomSheetModalProvider> (in AppProviders).
 */
export const BottomSheet = forwardRef<BottomSheetHandle, BottomSheetProps>(function BottomSheet(
  { title, children, footerAction, headerAction, onDismiss },
  ref,
) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const modal = useRef<BottomSheetModal>(null);
  const [open, setOpen] = useState(false);

  // Android Back closes the sheet first instead of leaving the screen
  useEffect(() => {
    if (!open) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      modal.current?.dismiss();
      return true;
    });
    return () => subscription.remove();
  }, [open]);

  useImperativeHandle(ref, () => ({
    present: () => modal.current?.present(),
    dismiss: () => modal.current?.dismiss(),
  }));

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        opacity={1}
        style={[props.style, { backgroundColor: theme.colors.backdrop }]}
        accessibilityLabel="Close"
      />
    ),
    [theme.colors.backdrop],
  );

  const renderFooter = useCallback(
    (props: BottomSheetFooterProps) =>
      footerAction ? (
        <BottomSheetFooter {...props}>
          <View
            style={{
              backgroundColor: theme.colors.surface,
              borderTopColor: theme.colors.border,
              borderTopWidth: theme.layout.hairline,
              paddingHorizontal: theme.spacing.lg,
              paddingTop: theme.spacing.md,
              paddingBottom: insets.bottom + theme.spacing.md,
            }}
          >
            <Button
              label={footerAction.label}
              onPress={footerAction.onPress}
              loading={footerAction.loading}
              fullWidth
              size="lg"
            />
          </View>
        </BottomSheetFooter>
      ) : null,
    [footerAction, insets.bottom, theme],
  );

  return (
    <BottomSheetModal
      ref={modal}
      enableDynamicSizing
      maxDynamicContentSize={undefined}
      topInset={insets.top + theme.spacing.xxl}
      backdropComponent={renderBackdrop}
      footerComponent={footerAction ? renderFooter : undefined}
      onChange={(index) => setOpen(index >= 0)}
      onDismiss={() => {
        setOpen(false);
        onDismiss?.();
      }}
      backgroundStyle={{
        backgroundColor: theme.colors.surface,
        borderTopLeftRadius: theme.radius.xl,
        borderTopRightRadius: theme.radius.xl,
      }}
      handleIndicatorStyle={{ backgroundColor: theme.colors.borderStrong, width: 40 }}
      accessible={false}
    >
      <BottomSheetScrollView
        // One tap selects an option even while the keyboard is open
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: theme.spacing.lg,
          // Room for the pinned footer button when there is one
          paddingBottom: insets.bottom + (footerAction ? 96 : theme.spacing.lg),
          gap: theme.spacing.md,
        }}
      >
        <View style={styles.titleRow}>
          <Text variant="title2" accessibilityRole="header" style={styles.flex}>
            {title}
          </Text>
          {headerAction ? (
            <Button label={headerAction.label} variant="ghost" onPress={headerAction.onPress} />
          ) : null}
        </View>
        {children}
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
});

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
});
