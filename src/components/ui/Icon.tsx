import Ionicons from '@expo/vector-icons/Ionicons';

import { useTheme, type ColorTokens } from '@/theme';

export type IconName = keyof typeof Ionicons.glyphMap;

type IconColor = {
  [K in keyof ColorTokens]: ColorTokens[K] extends string ? K : never;
}[keyof ColorTokens];

export interface IconProps {
  name: IconName;
  size?: 16 | 20 | 24 | 32;
  color?: IconColor;
  /** A colour already taken from a token object (e.g. a badge's fg). Overrides `color`. */
  tint?: string;
  /**
   * Icons are decorative by default (hidden from screen readers) because they sit next to a
   * text label. Pass a label only for icon-only meaning.
   */
  accessibilityLabel?: string;
}

/** Ionicons through tokens. Sizes on the 4 pt grid. */
export function Icon({ name, size = 20, color = 'text', tint, accessibilityLabel }: IconProps) {
  const theme = useTheme();
  return (
    <Ionicons
      name={name}
      size={size}
      color={tint ?? theme.colors[color]}
      accessible={Boolean(accessibilityLabel)}
      accessibilityLabel={accessibilityLabel}
      importantForAccessibility={accessibilityLabel ? 'yes' : 'no-hide-descendants'}
    />
  );
}
