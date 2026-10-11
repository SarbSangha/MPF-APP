import { Pressable, View, type PressableProps, type ViewProps } from 'react-native';

import { useTheme } from '@/theme';

interface CardBase {
  /** Inner padding (default lg = 16) */
  padded?: boolean;
}

export type CardProps =
  | (CardBase & ViewProps & { onPress?: undefined })
  | (CardBase &
      Omit<PressableProps, 'style'> & {
        onPress: PressableProps['onPress'];
        style?: ViewProps['style'];
      });

/** Clarity card: white surface, hairline border, no shadow. Pressable when onPress is given. */
export function Card({ padded = true, style, children, ...rest }: CardProps) {
  const theme = useTheme();
  const base = {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: theme.layout.hairline,
    borderRadius: theme.radius.lg,
    padding: padded ? theme.spacing.lg : 0,
    overflow: 'hidden' as const,
  };

  if ('onPress' in rest && rest.onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        style={({ pressed }) => [
          base,
          pressed && { backgroundColor: theme.colors.surfacePressed },
          style,
        ]}
        {...(rest as PressableProps)}
      >
        {children as PressableProps['children']}
      </Pressable>
    );
  }
  return (
    <View style={[base, style]} {...(rest as ViewProps)}>
      {children as ViewProps['children']}
    </View>
  );
}
