import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

import { Button } from './Button';

export interface StickyActionBarProps {
  onCall?: () => void;
  onWhatsApp?: () => void;
  /** Website mode: replaces Call and WhatsApp (src/config/contact.ts) */
  onExpertAdvice?: () => void;
  onEnquire: () => void;
  callLabel?: string;
  whatsAppLabel?: string;
  expertAdviceLabel?: string;
  enquireLabel?: string;
}

/**
 * Pinned to the bottom of every project screen: Call · WhatsApp · Enquire, or Expert Advice ·
 * Enquire (website mode). Enquire is the only gold (accent) button in the app. Pass as
 * <Screen footer>.
 */
export function StickyActionBar({
  onCall,
  onWhatsApp,
  onExpertAdvice,
  onEnquire,
  callLabel = 'Call',
  whatsAppLabel = 'WhatsApp',
  expertAdviceLabel = 'Expert Advice',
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
      testID="sticky-action-bar"
    >
      {onExpertAdvice ? (
        <View style={styles.wide}>
          <Button
            label={expertAdviceLabel}
            icon="chatbubbles-outline"
            variant="secondary"
            onPress={onExpertAdvice}
            fullWidth
            testID="action-expert-advice"
          />
        </View>
      ) : (
        <>
          {onCall ? (
            <View style={styles.side}>
              <Button
                label={callLabel}
                icon="call"
                variant="secondary"
                onPress={onCall}
                fullWidth
                testID="action-call"
              />
            </View>
          ) : null}
          {onWhatsApp ? (
            <View style={styles.side}>
              <Button
                label={whatsAppLabel}
                icon="logo-whatsapp"
                variant="secondary"
                onPress={onWhatsApp}
                fullWidth
                testID="action-whatsapp"
              />
            </View>
          ) : null}
        </>
      )}
      <View style={styles.main}>
        <Button
          label={enquireLabel}
          icon="chatbubble-ellipses"
          variant="accent"
          onPress={onEnquire}
          fullWidth
          testID="action-enquire"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center' },
  side: { flex: 1 },
  wide: { flex: 1.3 },
  main: { flex: 1.3 },
});
