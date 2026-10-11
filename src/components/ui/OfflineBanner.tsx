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
 * Shown above cached content when the latest refresh failed for lack of network.
 *
 * TODO(sprint-3): detect connectivity with expo-network (~57.0.2), batched with the maps native
 * change so it shares one EAS build. Until then "offline" means "the last request couldn't reach
 * the server" (ApiError kind network/timeout).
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
