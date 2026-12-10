import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface RadioOption<V extends string> {
  value: V;
  label: string;
  /** Secondary text, e.g. a project count */
  detail?: string;
  /** Leading icon (decorative; the label says what the option is) */
  icon?: IconName;
}

export interface RadioListProps<V extends string> {
  options: readonly RadioOption<V>[];
  value: V | null | undefined;
  onChange: (value: V) => void;
  /** Group label read by screen readers */
  accessibilityLabel?: string;
}

/**
 * Single choice from a short list (sort order, pickers, Settings > Appearance). In a card, give the
 * card the same small padding on every side so the selected row's highlight sits evenly inside.
 */
export function RadioList<V extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: RadioListProps<V>) {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={{ gap: theme.spacing.xxs }}
    >
      {options.map((option) => {
        const checked = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked }}
            accessibilityLabel={option.detail ? `${option.label}, ${option.detail}` : option.label}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.option,
              {
                minHeight: theme.layout.minTouch,
                paddingHorizontal: theme.spacing.md,
                gap: theme.spacing.md,
                borderRadius: theme.radius.md,
                backgroundColor: pressed
                  ? theme.colors.surfacePressed
                  : checked
                    ? theme.colors.primarySoft
                    : 'transparent',
              },
            ]}
          >
            {option.icon ? (
              <Icon name={option.icon} size={20} color={checked ? 'primary' : 'textMuted'} />
            ) : null}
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
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
});
