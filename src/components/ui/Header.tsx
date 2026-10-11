import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface HeaderAction {
  icon: IconName;
  /** Required: header actions are icon-only */
  accessibilityLabel: string;
  onPress: () => void;
}

export interface HeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  actions?: HeaderAction[];
  /** Brand area left of the title (e.g. the logo on Home) */
  leading?: React.ReactNode;
}

/** Deep-green brand header (from Heritage). Extends under the status bar (edge-to-edge). */
export function Header({ title, subtitle, onBack, actions = [], leading }: HeaderProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const iconButton = (action: HeaderAction) => (
    <Pressable
      key={action.accessibilityLabel}
      accessibilityRole="button"
      accessibilityLabel={action.accessibilityLabel}
      onPress={action.onPress}
      style={({ pressed }) => [
        styles.iconButton,
        { width: theme.layout.minTouch, height: theme.layout.minTouch, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Icon name={action.icon} size={24} color="onHeader" />
    </Pressable>
  );

  return (
    <View
      style={{
        backgroundColor: theme.colors.header,
        paddingTop: insets.top + theme.spacing.xs,
        paddingBottom: theme.spacing.sm,
        paddingHorizontal: theme.spacing.xs,
      }}
    >
      <View style={styles.row}>
        {onBack
          ? iconButton({ icon: 'arrow-back', accessibilityLabel: 'Back', onPress: onBack })
          : null}
        {leading ? <View style={{ marginLeft: theme.spacing.md }}>{leading}</View> : null}
        <View
          style={[
            styles.titles,
            { paddingHorizontal: onBack ? theme.spacing.xs : theme.spacing.md },
          ]}
        >
          <Text variant="title2" color="onHeader" numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? (
            <Text variant="caption" color="onHeaderMuted" numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {actions.map(iconButton)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  titles: { flex: 1 },
  iconButton: { alignItems: 'center', justifyContent: 'center' },
});
