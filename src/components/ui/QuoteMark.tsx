import FontAwesome from '@expo/vector-icons/FontAwesome';

import { useTheme } from '@/theme';

export interface QuoteMarkProps {
  size?: 24 | 32 | 40;
}

/**
 * The website's opening quotation mark on client stories, drawn as an icon (sharp at any size,
 * themed for light and dark) instead of the website's 42 px picture. Decorative: hidden from
 * screen readers.
 */
export function QuoteMark({ size = 32 }: QuoteMarkProps) {
  const theme = useTheme();
  return (
    <FontAwesome
      name="quote-left"
      size={size}
      color={theme.colors.primary}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}
