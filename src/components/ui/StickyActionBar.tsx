import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

import { ButtonRow, type ButtonRowItem } from './ButtonRow';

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
  /** Short labels for narrow phones and large text (icon above label) */
  callShortLabel?: string;
  whatsAppShortLabel?: string;
  expertAdviceShortLabel?: string;
  /** Screen-reader labels, always in full ("Chat on WhatsApp") */
  callAccessibilityLabel?: string;
  whatsAppAccessibilityLabel?: string;
  expertAdviceAccessibilityLabel?: string;
}

/**
 * Pinned to the bottom of every project screen: Call · WhatsApp · Enquire, or Expert Advice ·
 * Enquire (website mode). Enquire is the only gold (accent) button in the app, a little wider;
 * Call and WhatsApp share the rest equally. ButtonRow keeps every label whole at any width and
 * font size. Pass as <Screen footer>.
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
  callShortLabel,
  whatsAppShortLabel = 'Chat',
  expertAdviceShortLabel = 'Advice',
  callAccessibilityLabel,
  whatsAppAccessibilityLabel = 'Chat on WhatsApp',
  expertAdviceAccessibilityLabel,
}: StickyActionBarProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const items: ButtonRowItem[] = [];
  if (onExpertAdvice) {
    items.push({
      key: 'expert-advice',
      label: expertAdviceLabel,
      shortLabel: expertAdviceShortLabel,
      accessibilityLabel: expertAdviceAccessibilityLabel,
      icon: 'chatbubbles-outline',
      variant: 'secondary',
      onPress: onExpertAdvice,
      testID: 'action-expert-advice',
    });
  } else {
    if (onCall) {
      items.push({
        key: 'call',
        label: callLabel,
        shortLabel: callShortLabel,
        accessibilityLabel: callAccessibilityLabel,
        icon: 'call',
        variant: 'secondary',
        onPress: onCall,
        testID: 'action-call',
      });
    }
    if (onWhatsApp) {
      items.push({
        key: 'whatsapp',
        label: whatsAppLabel,
        shortLabel: whatsAppShortLabel,
        accessibilityLabel: whatsAppAccessibilityLabel,
        icon: 'logo-whatsapp',
        variant: 'secondary',
        onPress: onWhatsApp,
        testID: 'action-whatsapp',
      });
    }
  }
  items.push({
    key: 'enquire',
    label: enquireLabel,
    icon: 'chatbubble-ellipses',
    variant: 'accent',
    onPress: onEnquire,
    testID: 'action-enquire',
    flex: 1.4,
  });

  return (
    <View
      style={{
        backgroundColor: theme.colors.surface,
        borderTopColor: theme.colors.border,
        borderTopWidth: theme.layout.hairline,
        paddingTop: theme.spacing.sm,
        paddingBottom: insets.bottom + theme.spacing.sm,
        paddingHorizontal: theme.spacing.md,
      }}
      testID="sticky-action-bar"
    >
      <ButtonRow items={items} testID="sticky-action-row" />
    </View>
  );
}
