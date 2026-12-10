import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface ChipProps {
  label: string;
  /**
   * Filter chips: pass a boolean and the chip is a toggle whose state is announced. Leave it out
   * for action chips (a city shortcut, "Clear all"), which are plain buttons.
   */
  selected?: boolean;
  onPress?: () => void;
  /** Shows a × and makes the chip remove itself (active-filter chips) */
  onRemove?: () => void;
  icon?: IconName;
  /**
   * Dropdown chip (listing toolbar: Budget ▾): a button with a chevron that opens a picker.
   * `selected` then only shows that a value is chosen; it is not announced as a toggle.
   */
  dropdown?: boolean;
  /** Spoken label when it should differ from the visible one (counts, abbreviations) */
  accessibilityLabel?: string;
  /** For end-to-end tests */
  testID?: string;
}

/**
 * Display chip (BHK, configuration) when no handlers are given; filter chip with onPress;
 * removable active-filter chip with onRemove; dropdown chip (opens a picker) with dropdown. Interactive chips get a 48 dp touch target.
 */
export function Chip({
  label,
  selected,
  onPress,
  onRemove,
  icon,
  dropdown = false,
  accessibilityLabel,
  testID,
}: ChipProps) {
  const theme = useTheme();
  const isToggle = selected !== undefined && !onRemove && !dropdown;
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
      {dropdown ? <Icon name="chevron-down" size={16} tint={colors.fg} /> : null}
    </View>
  );

  if (!interactive) {
    return (
      <View accessible accessibilityLabel={accessibilityLabel ?? label}>
        {body}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole={isToggle ? 'togglebutton' : 'button'}
      accessibilityLabel={onRemove ? `Remove filter ${label}` : (accessibilityLabel ?? label)}
      accessibilityState={isToggle ? { checked: selected } : undefined}
      onPress={onRemove ?? onPress}
      testID={testID}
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
