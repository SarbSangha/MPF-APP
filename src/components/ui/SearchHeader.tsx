import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

import type { HeaderAction } from './Header';
import { Icon } from './Icon';
import { Text } from './Text';

export interface SearchHeaderProps {
  /** Shown in the box when there is no query; also the box's spoken label */
  placeholder: string;
  /** The current search term, shown in place of the placeholder */
  query?: string;
  /** The box is a button: it opens the search screen */
  onSearchPress: () => void;
  onBack?: () => void;
  backLabel?: string;
  /** Round icon buttons after the box (e.g. Saved) */
  actions?: HeaderAction[];
}

/**
 * Deep-green header for result screens: back, a search box that opens Search, and round icon
 * actions. Extends under the status bar (edge-to-edge), like Header.
 */
export function SearchHeader({
  placeholder,
  query,
  onSearchPress,
  onBack,
  backLabel = 'Back',
  actions = [],
}: SearchHeaderProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const roundButton = (action: HeaderAction) => (
    <Pressable
      key={action.accessibilityLabel}
      accessibilityRole="button"
      accessibilityLabel={action.accessibilityLabel}
      onPress={action.onPress}
      style={({ pressed }) => [
        styles.center,
        {
          width: theme.layout.minTouch,
          height: theme.layout.minTouch,
          borderRadius: theme.radius.pill,
          backgroundColor: theme.colors.surface,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <Icon name={action.icon} size={24} color="primary" />
    </Pressable>
  );

  return (
    <View
      style={[
        styles.row,
        {
          backgroundColor: theme.colors.header,
          paddingTop: insets.top + theme.spacing.sm,
          paddingBottom: theme.spacing.md,
          paddingHorizontal: theme.layout.screenPadding,
          gap: theme.spacing.sm,
        },
      ]}
    >
      {onBack
        ? roundButton({ icon: 'chevron-back', accessibilityLabel: backLabel, onPress: onBack })
        : null}
      <Pressable
        accessibilityRole="search"
        accessibilityLabel={query ? `${placeholder}: ${query}` : placeholder}
        onPress={onSearchPress}
        testID="search-header-box"
        style={({ pressed }) => [
          styles.row,
          styles.box,
          {
            minHeight: theme.layout.minTouch,
            borderRadius: theme.radius.pill,
            paddingHorizontal: theme.spacing.lg,
            gap: theme.spacing.sm,
            backgroundColor: pressed ? theme.colors.surfaceAlt : theme.colors.surface,
          },
        ]}
      >
        <Text
          variant="body"
          color={query ? 'text' : 'textSubtle'}
          numberOfLines={1}
          style={styles.box}
        >
          {query || placeholder}
        </Text>
        <Icon name="search" size={20} color="textMuted" />
      </Pressable>
      {actions.map(roundButton)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  box: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
});
