import { forwardRef } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from '@/theme';

import { Icon } from './Icon';

export interface SearchFieldProps extends Omit<TextInputProps, 'style' | 'placeholderTextColor'> {
  value: string;
  onChangeText: (text: string) => void;
  /** Read by screen readers and shown when empty */
  placeholder: string;
  clearLabel?: string;
  /** On the green header: white field */
  onHeader?: boolean;
}

/** Search input with icon, "search" return key and a clear button. */
export const SearchField = forwardRef<TextInput, SearchFieldProps>(function SearchField(
  { value, onChangeText, placeholder, clearLabel = 'Clear search', onHeader = false, ...rest },
  ref,
) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.field,
        {
          backgroundColor: onHeader ? theme.colors.surface : theme.colors.surfaceAlt,
          borderRadius: theme.radius.md,
          minHeight: theme.layout.minTouch,
          paddingLeft: theme.spacing.md,
          gap: theme.spacing.sm,
        },
      ]}
    >
      <Icon name="search" size={20} color="textMuted" />
      <TextInput
        ref={ref}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        placeholderTextColor={theme.colors.textSubtle}
        returnKeyType="search"
        autoCorrect={false}
        autoCapitalize="none"
        maxFontSizeMultiplier={theme.layout.maxFontScale}
        style={[styles.input, theme.typography.body, { color: theme.colors.text }]}
        {...rest}
      />
      {value ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={clearLabel}
          onPress={() => onChangeText('')}
          style={[styles.clear, { width: theme.layout.minTouch, height: theme.layout.minTouch }]}
        >
          <Icon name="close-circle" size={20} color="textMuted" />
        </Pressable>
      ) : (
        <View style={{ width: theme.spacing.md }} />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, alignSelf: 'stretch', paddingVertical: 8 },
  clear: { alignItems: 'center', justifyContent: 'center' },
});
