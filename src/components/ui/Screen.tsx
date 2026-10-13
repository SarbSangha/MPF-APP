import { useState } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';
import { KeyboardAwareScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

export interface ScreenProps {
  children: React.ReactNode;
  /** Scrollable content (default true) */
  scroll?: boolean;
  /** Fixed element above the content (usually <Header>) */
  header?: React.ReactNode;
  /** Fixed elements below the content (usually <StickyActionBar>) */
  footer?: React.ReactNode;
  /** Apply screen side padding (default true) */
  padded?: boolean;
  /** Add the bottom safe-area inset to the content (false when a tab bar or footer handles it) */
  bottomInset?: boolean;
  /**
   * The screen has text inputs. The focused field is scrolled above the keyboard and the footer
   * rides on top of it, so the keyboard never covers the field being typed in or the button
   * that continues. Every form screen sets this; never wrap a screen in KeyboardAvoidingView.
   */
  keyboard?: boolean;
  contentContainerStyle?: ScrollViewProps['contentContainerStyle'];
  refreshControl?: ScrollViewProps['refreshControl'];
  testID?: string;
}

/** Space kept between the focused field and the keyboard (or the footer riding on it) */
const FIELD_GAP = 24;

/**
 * Screen wrapper: background, edge-to-edge safe areas (Android and iOS), tablet width cap, and
 * header/footer slots. The header handles the top inset itself so its colour reaches the status bar.
 *
 * Keyboard: Android edge-to-edge (mandatory from targetSdk 35) no longer resizes the window for
 * the keyboard, so `keyboard` uses react-native-keyboard-controller instead of adjustResize.
 */
export function Screen({
  children,
  scroll = true,
  header,
  footer,
  padded = true,
  bottomInset = true,
  keyboard = false,
  contentContainerStyle,
  refreshControl,
  testID,
}: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [footerHeight, setFooterHeight] = useState(0);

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
    <View style={[styles.root, { backgroundColor: theme.colors.background }]} testID={testID}>
      {header}
      {scroll && keyboard ? (
        <KeyboardAwareScrollView
          style={styles.flex}
          contentContainerStyle={[inner, contentContainerStyle]}
          keyboardShouldPersistTaps="handled"
          // The footer sits on the keyboard, so the field must clear the footer too
          bottomOffset={FIELD_GAP + (footer ? footerHeight : 0)}
          refreshControl={refreshControl}
        >
          {children}
        </KeyboardAwareScrollView>
      ) : scroll ? (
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
      {footer && keyboard ? (
        // With the keyboard open the footer's own bottom inset is not needed: move it down by it
        <KeyboardStickyView
          offset={{ closed: 0, opened: insets.bottom }}
          onLayout={(event) => setFooterHeight(event.nativeEvent.layout.height)}
        >
          {footer}
        </KeyboardStickyView>
      ) : (
        footer
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  capped: { width: '100%', alignSelf: 'center' },
});
