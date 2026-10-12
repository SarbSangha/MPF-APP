import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

import { Icon } from './Icon';
import { Text } from './Text';

export interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Visible label; may contain links (pass Text with onPress inside) */
  label: ReactNode;
  /** Spoken label when `label` isn't plain text */
  accessibilityLabel: string;
  error?: string;
  testID?: string;
}

/** Checkbox with a 48 dp target, error message, and the checked state announced. */
export function Checkbox({
  checked,
  onChange,
  label,
  accessibilityLabel,
  error,
  testID,
}: CheckboxProps) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.xs }}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ checked }}
        aria-invalid={Boolean(error)}
        onPress={() => onChange(!checked)}
        testID={testID}
        style={[
          styles.row,
          {
            gap: theme.spacing.sm,
            minHeight: theme.layout.minTouch,
            paddingVertical: theme.spacing.xs,
          },
        ]}
      >
        <Icon
          name={checked ? 'checkbox' : 'square-outline'}
          size={24}
          color={error && !checked ? 'danger' : 'primary'}
        />
        <View style={styles.label}>
          {typeof label === 'string' ? <Text variant="label">{label}</Text> : label}
        </View>
      </Pressable>
      {error ? (
        <Text variant="caption" color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  label: { flex: 1 },
});
