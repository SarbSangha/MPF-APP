import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface ListRowProps {
  icon?: IconName;
  label: string;
  /** Short value at the end of the row (a count, the current choice, a version) */
  value?: string;
  /** Without onPress the row is plain text (e.g. the app version) */
  onPress?: () => void;
  /** Red label and icon, for actions that remove something */
  danger?: boolean;
  /** Opens outside the app (shows an "open" icon instead of a chevron) */
  external?: boolean;
  testID?: string;
}

/** One row of a settings-style list inside a `<Card padded={false}>`; separate rows with ListDivider. */
export function ListRow({
  icon,
  label,
  value,
  onPress,
  danger = false,
  external = false,
  testID,
}: ListRowProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? (external ? 'link' : 'button') : 'text'}
      accessibilityLabel={value ? `${label}, ${value}` : label}
      disabled={!onPress}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.row,
        {
          gap: theme.spacing.md,
          minHeight: theme.layout.minTouch + theme.spacing.sm,
          paddingHorizontal: theme.spacing.lg,
          backgroundColor: pressed ? theme.colors.surfacePressed : 'transparent',
        },
      ]}
    >
      {icon ? <Icon name={icon} size={24} color={danger ? 'danger' : 'textMuted'} /> : null}
      <Text variant="body" color={danger ? 'danger' : 'text'} style={styles.flex}>
        {label}
      </Text>
      {value ? (
        <Text variant="label" color="textMuted">
          {value}
        </Text>
      ) : null}
      {onPress ? (
        <Icon name={external ? 'open-outline' : 'chevron-forward'} size={20} color="textSubtle" />
      ) : null}
    </Pressable>
  );
}

export function ListDivider() {
  const theme = useTheme();
  return <View style={{ height: theme.layout.hairline, backgroundColor: theme.colors.border }} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
});
