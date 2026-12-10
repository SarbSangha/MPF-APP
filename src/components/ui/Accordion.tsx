import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

import { Icon } from './Icon';
import { Text } from './Text';

export interface AccordionItemProps {
  title: string;
  /** Rendered only while open */
  children: ReactNode;
  initiallyOpen?: boolean;
  /** Spoken instead of the title when several items share a title ("Why this score") */
  accessibilityLabel?: string;
  testID?: string;
}

/** One question/section that opens in place (FAQs). Content isn't rendered while closed. */
export function AccordionItem({
  title,
  children,
  initiallyOpen = false,
  accessibilityLabel,
  testID,
}: AccordionItemProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <View
      style={{
        borderBottomColor: theme.colors.border,
        borderBottomWidth: theme.layout.hairline,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((value) => !value)}
        testID={testID}
        style={({ pressed }) => [
          styles.header,
          {
            minHeight: theme.layout.minTouch,
            paddingVertical: theme.spacing.md,
            gap: theme.spacing.md,
            backgroundColor: pressed ? theme.colors.surfacePressed : 'transparent',
          },
        ]}
      >
        <Text variant="bodyStrong" style={styles.title}>
          {title}
        </Text>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={20} color="textMuted" />
      </Pressable>
      {open ? <View style={{ paddingBottom: theme.spacing.lg }}>{children}</View> : null}
    </View>
  );
}

/** A list of AccordionItems with a top rule. */
export function Accordion({ children, testID }: { children: ReactNode; testID?: string }) {
  const theme = useTheme();
  return (
    <View
      testID={testID}
      style={{ borderTopColor: theme.colors.border, borderTopWidth: theme.layout.hairline }}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1 },
});
