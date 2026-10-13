import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

import { Button } from './Button';
import { Card } from './Card';
import type { IconName } from './Icon';
import { Text } from './Text';

export interface PermissionCardProps {
  title: string;
  message: string;
  actionLabel: string;
  actionIcon?: IconName;
  onAction: () => void;
  testID?: string;
}

/**
 * A permission that is off, with the one thing to do about it: ask again, or open the phone's
 * Settings when the system will not ask again. Hide it when the permission is granted.
 */
export function PermissionCard({
  title,
  message,
  actionLabel,
  actionIcon,
  onAction,
  testID,
}: PermissionCardProps) {
  const theme = useTheme();
  return (
    <Card style={{ gap: theme.spacing.sm }} testID={testID}>
      <Text variant="title3" accessibilityRole="header">
        {title}
      </Text>
      <Text variant="body" color="textMuted">
        {message}
      </Text>
      <View style={styles.start}>
        <Button
          variant="ghost"
          icon={actionIcon}
          label={actionLabel}
          onPress={onAction}
          testID={testID ? `${testID}-action` : undefined}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({ start: { alignItems: 'flex-start' } });
