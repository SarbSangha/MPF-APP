import { forwardRef, useRef, useImperativeHandle, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './Text';

export interface OtpInputProps {
  value: string;
  onChange: (code: string) => void;
  length: number;
  /** Spoken label, e.g. "Verification code, 4 digits" */
  accessibilityLabel: string;
  error?: boolean;
  editable?: boolean;
  autoFocus?: boolean;
  testID?: string;
}

export interface OtpInputHandle {
  focus: () => void;
}

/**
 * One-time code boxes backed by a single hidden-looking TextInput, so paste, SMS autofill
 * (Android autoComplete="sms-otp", iOS textContentType="oneTimeCode") and the screen reader all
 * see one field. No native library.
 */
export const OtpInput = forwardRef<OtpInputHandle, OtpInputProps>(function OtpInput(
  {
    value,
    onChange,
    length,
    accessibilityLabel,
    error = false,
    editable = true,
    autoFocus,
    testID,
  },
  ref,
) {
  const theme = useTheme();
  const input = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);
  useImperativeHandle(ref, () => ({ focus: () => input.current?.focus() }));

  const boxes = Array.from({ length }, (_, index) => value[index] ?? '');
  const active = Math.min(value.length, length - 1);

  return (
    <Pressable
      onPress={() => input.current?.focus()}
      accessible={false}
      style={[styles.row, { gap: theme.spacing.md }]}
    >
      {boxes.map((digit, index) => {
        const isActive = focused && index === active;
        return (
          <View
            key={index}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
            style={[
              styles.box,
              {
                width: theme.layout.minTouch + theme.spacing.sm,
                height: theme.layout.minTouch + theme.spacing.md,
                borderRadius: theme.radius.md,
                borderWidth: isActive || error ? 2 : theme.layout.hairline,
                borderColor: error
                  ? theme.colors.danger
                  : isActive
                    ? theme.colors.focus
                    : theme.colors.borderStrong,
                backgroundColor: editable ? theme.colors.surface : theme.colors.surfaceAlt,
              },
            ]}
          >
            <Text variant="title1">{digit}</Text>
          </View>
        );
      })}
      <TextInput
        ref={input}
        value={value}
        onChangeText={(text) => onChange(text.replace(/\D/g, '').slice(0, length))}
        keyboardType="number-pad"
        inputMode="numeric"
        autoComplete="sms-otp"
        textContentType="oneTimeCode"
        maxLength={length}
        editable={editable}
        autoFocus={autoFocus}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        caretHidden
        accessibilityLabel={accessibilityLabel}
        aria-invalid={error}
        testID={testID}
        // Covers the boxes so taps and long-press paste land on the real input
        style={[StyleSheet.absoluteFill, styles.overlay]}
      />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignSelf: 'flex-start' },
  box: { alignItems: 'center', justifyContent: 'center' },
  overlay: { opacity: 0.02, color: 'transparent' },
});
