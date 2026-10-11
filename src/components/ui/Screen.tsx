import { ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

export interface ScreenProps {
  children: React.ReactNode;
  /** Wrap content in a ScrollView (default true). Lists should pass false and use FlashList. */
  scroll?: boolean;
  /** Fixed elements above the content (usually <Header>) */
  header?: React.ReactNode;
  /** Fixed elements below the content (usually <StickyActionBar>) */
  footer?: React.ReactNode;
  /** Apply screen side padding (default true) */
  padded?: boolean;
  /** Add the bottom safe-area inset to the content (false when a tab bar or footer handles it) */
  bottomInset?: boolean;
  contentContainerStyle?: ScrollViewProps['contentContainerStyle'];
  refreshControl?: ScrollViewProps['refreshControl'];
}

/**
 * Screen wrapper: background, edge-to-edge safe areas (Android and iOS), tablet width cap, and
 * header/footer slots. The header handles the top inset itself so its colour reaches the status bar.
 */
export function Screen({
  children,
  scroll = true,
  header,
  footer,
  padded = true,
  bottomInset = true,
  contentContainerStyle,
  refreshControl,
}: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const inner = [
    styles.capped,
    {
      maxWidth: theme.layout.maxContentWidth,
      paddingHorizontal: padded ? theme.layout.screenPadding : 0,
      paddingTop: header ? 0 : insets.top,
      paddingBottom: bottomInset && !footer ? insets.bottom + theme.spacing.lg : theme.spacing.lg,
    },
  ];

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      {header}
      {scroll ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[inner, contentContainerStyle]}
          keyboardShouldPersistTaps="handled"
          refreshControl={refreshControl}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, inner, contentContainerStyle]}>{children}</View>
      )}
      {footer}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  capped: { width: '100%', alignSelf: 'center' },
});
