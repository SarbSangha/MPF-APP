import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { forwardRef, useCallback, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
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
  /** Sticky button at the bottom, e.g. "Show 159 projects" */
  footerAction?: { label: string; onPress: () => void };
  onDismiss?: () => void;
}

/**
 * Bottom sheet for filters, sort and pickers (@gorhom/bottom-sheet modal). Sizes to its content,
 * scrolls when taller than the screen, closes on backdrop tap, swipe down or Android back.
 * Needs <BottomSheetModalProvider> (in AppProviders).
 */
export const BottomSheet = forwardRef<BottomSheetHandle, BottomSheetProps>(function BottomSheet(
  { title, children, footerAction, onDismiss },
  ref,
) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const modal = useRef<BottomSheetModal>(null);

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

  return (
    <BottomSheetModal
      ref={modal}
      enableDynamicSizing
      maxDynamicContentSize={undefined}
      topInset={insets.top + theme.spacing.xxl}
      backdropComponent={renderBackdrop}
      onDismiss={onDismiss}
      backgroundStyle={{
        backgroundColor: theme.colors.surface,
        borderTopLeftRadius: theme.radius.xl,
        borderTopRightRadius: theme.radius.xl,
      }}
      handleIndicatorStyle={{ backgroundColor: theme.colors.borderStrong, width: 40 }}
      accessible={false}
    >
      <BottomSheetScrollView
        contentContainerStyle={{
          paddingHorizontal: theme.spacing.lg,
          paddingBottom: insets.bottom + theme.spacing.lg,
          gap: theme.spacing.md,
        }}
      >
        <Text variant="title2" accessibilityRole="header">
          {title}
        </Text>
        {children}
        {footerAction ? (
          <View style={[styles.footer, { paddingTop: theme.spacing.sm }]}>
            <Button label={footerAction.label} onPress={footerAction.onPress} fullWidth size="lg" />
          </View>
        ) : null}
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
});

const styles = StyleSheet.create({
  footer: { alignSelf: 'stretch' },
});
