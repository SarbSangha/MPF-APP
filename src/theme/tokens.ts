import { Easing } from 'react-native-reanimated';

import type { TextStyle } from 'react-native';

/**
 * Non-colour design tokens. 4 pt grid: every spacing, size and radius is a multiple of 4
 * (2 only for hairline details). See docs/design/system.md.
 */
export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

/** Inter, bundled in assets/fonts. One family per weight: Android won't synthesise weights. */
export const fontFamily = {
  regular: 'Inter-Regular',
  medium: 'Inter-Medium',
  semibold: 'Inter-SemiBold',
  bold: 'Inter-Bold',
} as const;

type TypeStyle = Pick<
  TextStyle,
  'fontFamily' | 'fontSize' | 'lineHeight' | 'letterSpacing' | 'fontVariant'
>;

const tabular: TextStyle['fontVariant'] = ['tabular-nums'];

export const typography = {
  display: { fontFamily: fontFamily.bold, fontSize: 28, lineHeight: 36, letterSpacing: -0.3 },
  title1: { fontFamily: fontFamily.bold, fontSize: 22, lineHeight: 28, letterSpacing: -0.2 },
  title2: { fontFamily: fontFamily.semibold, fontSize: 18, lineHeight: 24 },
  title3: { fontFamily: fontFamily.semibold, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: fontFamily.regular, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fontFamily.semibold, fontSize: 15, lineHeight: 22 },
  /** Long-form articles (blog posts): bigger, with room between lines, like 99acres' reader */
  reading: { fontFamily: fontFamily.regular, fontSize: 17, lineHeight: 28 },
  label: { fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 16 },
  button: { fontFamily: fontFamily.semibold, fontSize: 15, lineHeight: 20 },
  price: { fontFamily: fontFamily.bold, fontSize: 18, lineHeight: 24, fontVariant: tabular },
  priceLarge: { fontFamily: fontFamily.bold, fontSize: 24, lineHeight: 32, fontVariant: tabular },
} as const satisfies Record<string, TypeStyle>;

export type TypographyVariant = keyof typeof typography;

/** Elevation is used sparingly (Clarity is flat): only floating layers get a shadow. */
export const elevation = {
  none: {},
  floating: {
    shadowColor: '#000000',
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
} as const;

export const motion = {
  duration: { fast: 120, base: 200, slow: 320 },
  easing: {
    standard: Easing.bezier(0.2, 0, 0, 1),
    exit: Easing.bezier(0.3, 0, 1, 1),
  },
} as const;

export const layout = {
  /** Minimum touch target (Android 48 dp; covers iOS 44 pt) */
  minTouch: 48,
  screenPadding: spacing.lg,
  /** Reading width cap on tablets */
  maxContentWidth: 720,
  hairline: 1,
  /** Largest system font scale we lay out for; beyond it text stops growing */
  maxFontScale: 2,
  /**
   * Tab bar labels grow less (five tabs share 360 dp: about 72 dp each), like the system tab
   * bars; at 2× they would be cut. Labels everywhere else still reach maxFontScale.
   */
  maxTabLabelScale: 1.3,
} as const;
