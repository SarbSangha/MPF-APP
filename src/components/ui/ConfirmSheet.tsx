import { forwardRef, useImperativeHandle, useRef } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme';

import { BottomSheet, type BottomSheetHandle } from './BottomSheet';
import { Button } from './Button';
import { Text } from './Text';

export interface ConfirmSheetHandle {
  open: () => void;
  close: () => void;
}

export interface ConfirmSheetProps {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  /** Red confirm button, for actions that remove something */
  destructive?: boolean;
  /** The sheet closes first, then this runs */
  onConfirm: () => void;
  /** Cancel button, backdrop, swipe down or Android Back */
  onCancel?: () => void;
  /** Prefix for test IDs: `${prefix}-confirm`, `${prefix}-cancel` */
  testIDPrefix: string;
}

/**
 * "Are you sure?" as a themed bottom sheet (light and dark), used instead of the system alert,
 * which ignores the app's theme. Cancel, backdrop tap, swipe down and Android Back all cancel.
 */
export const ConfirmSheet = forwardRef<ConfirmSheetHandle, ConfirmSheetProps>(function ConfirmSheet(
  {
    title,
    message,
    confirmLabel,
    cancelLabel,
    destructive = false,
    onConfirm,
    onCancel,
    testIDPrefix,
  },
  ref,
) {
  const theme = useTheme();
  const sheet = useRef<BottomSheetHandle>(null);
  // Dismissing by any route other than Confirm counts as Cancel
  const confirmed = useRef(false);

  useImperativeHandle(ref, () => ({
    open: () => {
      confirmed.current = false;
      sheet.current?.present();
    },
    close: () => sheet.current?.dismiss(),
  }));

  return (
    <BottomSheet
      ref={sheet}
      title={title}
      onDismiss={() => {
        if (!confirmed.current) onCancel?.();
      }}
    >
      <Text variant="body" color="textMuted">
        {message}
      </Text>
      <View style={{ gap: theme.spacing.sm, paddingTop: theme.spacing.sm }}>
        <Button
          label={confirmLabel}
          variant={destructive ? 'danger' : 'primary'}
          size="lg"
          fullWidth
          onPress={() => {
            confirmed.current = true;
            sheet.current?.dismiss();
            onConfirm();
          }}
          testID={`${testIDPrefix}-confirm`}
        />
        <Button
          label={cancelLabel}
          variant="ghost"
          fullWidth
          onPress={() => sheet.current?.dismiss()}
          testID={`${testIDPrefix}-cancel`}
        />
      </View>
    </BottomSheet>
  );
});
