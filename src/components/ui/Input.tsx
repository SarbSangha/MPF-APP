import { forwardRef, useId, useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './Text';

export interface InputProps extends Omit<TextInputProps, 'style' | 'placeholderTextColor'> {
  /** Visible label above the field (never placeholder-only) */
  label: string;
  /** Validation message; turns the field red and is announced */
  error?: string;
  helper?: string;
  /** Fixed text before the value, e.g. "+91" for Indian phone numbers */
  prefix?: string;
  required?: boolean;
}

/**
 * Text field with label, helper and error. Works with React Hook Form via a Controller
 * (value / onChangeText / onBlur). Grows with the system font size.
 */
export const Input = forwardRef<TextInput, InputProps>(function Input(
  { label, error, helper, prefix, required, onFocus, onBlur, editable = true, ...rest },
  ref,
) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const helperId = useId();

  const borderColor = error
    ? theme.colors.danger
    : focused
      ? theme.colors.focus
      : theme.colors.borderStrong;

  return (
    <View style={{ gap: theme.spacing.xs }}>
      <Text variant="label" color="text">
        {label}
        {required ? (
          <Text variant="label" color="danger">
            {' *'}
          </Text>
        ) : null}
      </Text>
      <View
        style={[
          styles.field,
          {
            borderColor,
            borderWidth: focused || error ? 2 : theme.layout.hairline,
            borderRadius: theme.radius.md,
            backgroundColor: editable ? theme.colors.surface : theme.colors.surfaceAlt,
            minHeight: theme.layout.minTouch,
            paddingHorizontal: theme.spacing.md,
            gap: theme.spacing.sm,
          },
        ]}
      >
        {prefix ? (
          <Text variant="body" color="textMuted" accessibilityElementsHidden>
            {prefix}
          </Text>
        ) : null}
        <TextInput
          ref={ref}
          accessibilityLabel={prefix ? `${label}, ${prefix}` : label}
          accessibilityHint={error ?? helper}
          aria-describedby={helperId}
          aria-invalid={Boolean(error)}
          editable={editable}
          placeholderTextColor={theme.colors.textSubtle}
          maxFontSizeMultiplier={theme.layout.maxFontScale}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            styles.input,
            theme.typography.body,
            { color: theme.colors.text, paddingVertical: theme.spacing.sm },
          ]}
          {...rest}
        />
      </View>
      {error ? (
        <Text nativeID={helperId} variant="caption" color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : helper ? (
        <Text nativeID={helperId} variant="caption" color="textMuted">
          {helper}
        </Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center' },
  // Fills the whole box (48 dp), so a tap anywhere on the field focuses it
  input: { flex: 1, alignSelf: 'stretch' },
});
