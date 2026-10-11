import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface ChipProps {
  label: string;
  /** Filter chips: selected state is announced to screen readers */
  selected?: boolean;
  onPress?: () => void;
  /** Shows a × and makes the chip remove itself (active-filter chips) */
  onRemove?: () => void;
  icon?: IconName;
}

/**
 * Display chip (BHK, configuration) when no handlers are given; filter chip with onPress;
 * removable active-filter chip with onRemove. Interactive chips get a 48 dp touch target.
 */
export function Chip({ label, selected = false, onPress, onRemove, icon }: ChipProps) {
  const theme = useTheme();
  const colors = selected ? theme.colors.chipSelected : theme.colors.chip;
  const interactive = Boolean(onPress || onRemove);

  const body = (
    <View
      style={[
        styles.chip,
        {
          backgroundColor: colors.bg,
          borderRadius: theme.radius.pill,
          paddingHorizontal: theme.spacing.md,
          gap: theme.spacing.xs,
          minHeight: 32,
        },
      ]}
    >
      {icon ? <Icon name={icon} size={16} tint={colors.fg} /> : null}
      <Text variant="label" numberOfLines={1} style={{ color: colors.fg }}>
        {label}
      </Text>
      {onRemove ? <Icon name="close" size={16} tint={colors.fg} /> : null}
    </View>
  );

  if (!interactive) {
    return (
      <View accessible accessibilityLabel={label}>
        {body}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole={onRemove ? 'button' : 'togglebutton'}
      accessibilityLabel={onRemove ? `Remove filter ${label}` : label}
      accessibilityState={onRemove ? undefined : { checked: selected }}
      onPress={onRemove ?? onPress}
      // Visual chip is 32 dp; the touch area is extended to 48 dp
      hitSlop={{ top: 8, bottom: 8 }}
      style={({ pressed }) => [styles.touch, pressed && { opacity: 0.8 }]}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start' },
  touch: { alignSelf: 'flex-start' },
});
