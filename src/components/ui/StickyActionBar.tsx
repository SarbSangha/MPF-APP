import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

import { Button } from './Button';

export interface StickyActionBarProps {
  onCall?: () => void;
  onWhatsApp?: () => void;
  onEnquire: () => void;
  enquireLabel?: string;
}

/**
 * Call · WhatsApp · Enquire, pinned to the bottom of every project screen. Enquire is the only
 * gold (accent) button in the app. Pass as <Screen footer>.
 */
export function StickyActionBar({
  onCall,
  onWhatsApp,
  onEnquire,
  enquireLabel = 'Enquire',
}: StickyActionBarProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.border,
          borderTopWidth: theme.layout.hairline,
          paddingTop: theme.spacing.sm,
          paddingBottom: insets.bottom + theme.spacing.sm,
          paddingHorizontal: theme.spacing.md,
          gap: theme.spacing.sm,
        },
      ]}
    >
      {onCall ? (
        <View style={styles.side}>
          <Button label="Call" icon="call" variant="secondary" onPress={onCall} fullWidth />
        </View>
      ) : null}
      {onWhatsApp ? (
        <View style={styles.side}>
          <Button
            label="WhatsApp"
            icon="logo-whatsapp"
            variant="secondary"
            onPress={onWhatsApp}
            fullWidth
          />
        </View>
      ) : null}
      <View style={styles.main}>
        <Button
          label={enquireLabel}
          icon="chatbubble-ellipses"
          variant="accent"
          onPress={onEnquire}
          fullWidth
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center' },
  side: { flex: 1 },
  main: { flex: 1.3 },
});
