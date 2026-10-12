import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

import { Button } from './Button';
import { Icon } from './Icon';
import { Text } from './Text';

export interface OfflineBannerProps {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}

/**
 * Shown above saved content while the device is offline (real connectivity from expo-network,
 * src/lib/network.ts). The content may be out of date; Retry refetches.
 */
export function OfflineBanner({ message, onRetry, retryLabel = 'Retry' }: OfflineBannerProps) {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.banner,
        {
          backgroundColor: theme.colors.surfaceAlt,
          borderColor: theme.colors.border,
          borderWidth: theme.layout.hairline,
          borderRadius: theme.radius.md,
          paddingHorizontal: theme.spacing.md,
          gap: theme.spacing.sm,
        },
      ]}
    >
      <Icon name="cloud-offline-outline" size={20} color="textMuted" />
      <Text variant="label" color="textMuted" style={styles.flex}>
        {message}
      </Text>
      {onRetry ? <Button label={retryLabel} variant="ghost" onPress={onRetry} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  flex: { flex: 1 },
});
