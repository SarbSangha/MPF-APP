import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

import { Icon } from './Icon';

export interface SheetSearchFieldProps {
  value: string;
  onChangeText: (text: string) => void;
  /** Shown when empty; also the spoken label */
  placeholder: string;
  clearLabel?: string;
  autoFocus?: boolean;
  testID?: string;
}

/**
 * Search box for inside a BottomSheet (city picker, long Select lists). It uses the sheet's own
 * text input, which keeps the field above the keyboard; a plain TextInput would be covered.
 */
export function SheetSearchField({
  value,
  onChangeText,
  placeholder,
  clearLabel = 'Clear search',
  autoFocus = false,
  testID,
}: SheetSearchFieldProps) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.field,
        {
          backgroundColor: theme.colors.surfaceAlt,
          borderRadius: theme.radius.md,
          minHeight: theme.layout.minTouch,
          paddingLeft: theme.spacing.md,
          gap: theme.spacing.sm,
          marginBottom: theme.spacing.sm,
        },
      ]}
    >
      <Icon name="search" size={20} color="textMuted" />
      <BottomSheetTextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        placeholderTextColor={theme.colors.textSubtle}
        autoCorrect={false}
        autoCapitalize="none"
        autoFocus={autoFocus}
        returnKeyType="search"
        maxFontSizeMultiplier={theme.layout.maxFontScale}
        testID={testID}
        style={[styles.input, theme.typography.body, { color: theme.colors.text }]}
      />
      {value ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={clearLabel}
          onPress={() => onChangeText('')}
          style={[styles.center, { width: theme.layout.minTouch, height: theme.layout.minTouch }]}
        >
          <Icon name="close-circle" size={20} color="textMuted" />
        </Pressable>
      ) : (
        <View style={{ width: theme.spacing.md }} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, alignSelf: 'stretch', paddingVertical: 8 },
  center: { alignItems: 'center', justifyContent: 'center' },
});
