import { ActivityIndicator, Pressable, StyleSheet, View, type PressableProps } from 'react-native';

import { useTheme, type Theme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'accent' | 'danger';

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  label: string;
  /**
   * primary: green, main action · accent: gold, reserved for Enquire · secondary: soft green
   * (Call, WhatsApp) · ghost: text only · danger: destructive (delete account)
   */
  variant?: ButtonVariant;
  icon?: IconName;
  loading?: boolean;
  fullWidth?: boolean;
  size?: 'md' | 'lg';
  /** inline: icon beside the label · stacked: icon above it (narrow rows; see ButtonRow) */
  layout?: 'inline' | 'stacked';
  /** Smaller side padding, for buttons that share a row */
  dense?: boolean;
}

/** Icon size and the spacing ButtonRow measures against */
export const BUTTON_ICON_SIZE = 20;

function palette(theme: Theme, variant: ButtonVariant, pressed: boolean) {
  const c = theme.colors;
  switch (variant) {
    case 'primary':
      return { bg: pressed ? c.primaryPressed : c.primary, fg: 'onPrimary' as const };
    case 'accent':
      return { bg: pressed ? c.accentPressed : c.accent, fg: 'onAccent' as const };
    case 'secondary':
      return { bg: pressed ? c.surfacePressed : c.primarySoft, fg: 'primary' as const };
    case 'danger':
      return { bg: c.danger, fg: 'onDanger' as const };
    case 'ghost':
      return { bg: pressed ? c.surfacePressed : 'transparent', fg: 'primary' as const };
  }
}

export function Button({
  label,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  fullWidth = false,
  size = 'md',
  layout = 'inline',
  dense = false,
  accessibilityHint,
  ...rest
}: ButtonProps) {
  const theme = useTheme();
  const inactive = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      hitSlop={4}
      style={({ pressed }) => {
        const colors = palette(theme, variant, pressed);
        return [
          styles.base,
          {
            backgroundColor: colors.bg,
            borderRadius: theme.radius.md,
            minHeight: size === 'lg' ? 56 : theme.layout.minTouch,
            paddingHorizontal: dense ? theme.spacing.sm : theme.spacing.lg,
            paddingVertical: layout === 'stacked' ? theme.spacing.xs : 0,
            opacity: disabled ? 0.45 : pressed && variant === 'danger' ? 0.85 : 1,
          },
          fullWidth && styles.fullWidth,
        ];
      }}
      {...rest}
    >
      {({ pressed }) => {
        const colors = palette(theme, variant, pressed);
        const fg = colors.fg;
        return (
          <View
            style={[
              styles.content,
              layout === 'stacked' ? styles.stacked : null,
              { gap: layout === 'stacked' ? theme.spacing.xxs : theme.spacing.sm },
            ]}
          >
            {loading ? (
              <ActivityIndicator color={theme.colors[fg]} accessibilityElementsHidden />
            ) : icon ? (
              <Icon name={icon} size={BUTTON_ICON_SIZE} color={fg} />
            ) : null}
            {/* Shrinks (and in the worst case ellipsizes) inside the button, never past its edge */}
            <Text variant="button" color={fg} numberOfLines={1} style={styles.label}>
              {label}
            </Text>
          </View>
        );
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
  fullWidth: { alignSelf: 'stretch' },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: '100%',
  },
  stacked: { flexDirection: 'column' },
  label: { flexShrink: 1 },
});
