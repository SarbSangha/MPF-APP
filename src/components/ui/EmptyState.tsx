import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface EmptyStateProps {
  icon?: IconName;
  title: string;
  /** Why it's empty, in plain words */
  message?: string;
  /** The next step, e.g. "Clear filters" */
  actionLabel?: string;
  onAction?: () => void;
}

/** Every empty list says why and offers the next step (docs/design/principles.md → States). */
export function EmptyState({
  icon = 'search',
  title,
  message,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  const theme = useTheme();
  return (
    <View style={[styles.root, { padding: theme.spacing.xxl, gap: theme.spacing.md }]}>
      <View
        style={[
          styles.iconCircle,
          { backgroundColor: theme.colors.primarySoft, borderRadius: theme.radius.pill },
        ]}
      >
        <Icon name={icon} size={32} color="onPrimarySoft" />
      </View>
      <Text variant="title3" align="center" accessibilityRole="header">
        {title}
      </Text>
      {message ? (
        <Text variant="body" color="textMuted" align="center">
          {message}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Button label={actionLabel} variant="secondary" onPress={onAction} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', justifyContent: 'center' },
  iconCircle: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
});
