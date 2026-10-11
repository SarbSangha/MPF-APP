import { useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

import { BottomSheet, type BottomSheetHandle } from './BottomSheet';
import { Icon } from './Icon';
import { Text } from './Text';

export interface SelectOption<V extends string> {
  value: V;
  label: string;
  /** Secondary text, e.g. a project count */
  detail?: string;
}

export interface SelectProps<V extends string> {
  label: string;
  value: V | null;
  options: readonly SelectOption<V>[];
  onChange: (value: V) => void;
  placeholder?: string;
  error?: string;
}

/** Field that opens a bottom sheet of options (city picker, sort, enquiry type). */
export function Select<V extends string>({
  label,
  value,
  options,
  onChange,
  placeholder = 'Choose',
  error,
}: SelectProps<V>) {
  const theme = useTheme();
  const sheet = useRef<BottomSheetHandle>(null);
  const selected = options.find((option) => option.value === value);

  return (
    <View style={{ gap: theme.spacing.xs }}>
      <Text variant="label">{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${selected?.label ?? 'not chosen'}`}
        accessibilityHint="Opens a list of options"
        onPress={() => sheet.current?.present()}
        style={({ pressed }) => [
          styles.field,
          {
            minHeight: theme.layout.minTouch,
            borderRadius: theme.radius.md,
            borderWidth: error ? 2 : theme.layout.hairline,
            borderColor: error ? theme.colors.danger : theme.colors.borderStrong,
            backgroundColor: pressed ? theme.colors.surfacePressed : theme.colors.surface,
            paddingHorizontal: theme.spacing.md,
          },
        ]}
      >
        <Text variant="body" color={selected ? 'text' : 'textSubtle'} style={styles.flex}>
          {selected?.label ?? placeholder}
        </Text>
        <Icon name="chevron-down" size={20} color="textMuted" />
      </Pressable>
      {error ? (
        <Text variant="caption" color="danger">
          {error}
        </Text>
      ) : null}

      <BottomSheet ref={sheet} title={label}>
        <View accessibilityRole="radiogroup">
          {options.map((option) => {
            const checked = option.value === value;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                accessibilityState={{ checked }}
                accessibilityLabel={
                  option.detail ? `${option.label}, ${option.detail}` : option.label
                }
                onPress={() => {
                  onChange(option.value);
                  sheet.current?.dismiss();
                }}
                style={({ pressed }) => [
                  styles.option,
                  {
                    minHeight: theme.layout.minTouch,
                    paddingHorizontal: theme.spacing.sm,
                    borderRadius: theme.radius.md,
                    backgroundColor: pressed
                      ? theme.colors.surfacePressed
                      : checked
                        ? theme.colors.primarySoft
                        : 'transparent',
                  },
                ]}
              >
                <View style={styles.flex}>
                  <Text variant={checked ? 'bodyStrong' : 'body'}>{option.label}</Text>
                  {option.detail ? (
                    <Text variant="caption" color="textMuted">
                      {option.detail}
                    </Text>
                  ) : null}
                </View>
                {checked ? <Icon name="checkmark" size={20} color="primary" /> : null}
              </Pressable>
            );
          })}
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center' },
  option: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
});
