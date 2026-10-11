import type { TextStyle, ViewStyle } from 'react-native';

/**
 * Shape shared by the three Sprint 0 design directions. After a direction is chosen it becomes
 * the app's token set in src/theme/ (step 8) and the other two are deleted.
 */
export type ColorScheme = 'light' | 'dark';

export interface BadgeColors {
  bg: string;
  fg: string;
}

export interface Palette {
  background: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textMuted: string;
  border: string;
  /** Main call to action (Enquire) */
  primary: string;
  onPrimary: string;
  /** Secondary actions (Call, WhatsApp) */
  secondary: string;
  onSecondary: string;
  /** Gold, as a fill */
  accent: string;
  onAccent: string;
  /** Gold-family colour that passes AA as text on `surface` */
  accentText: string;
  price: string;
  header: string;
  onHeader: string;
  chip: BadgeColors;
  badge: {
    rera: BadgeColors;
    newLaunch: BadgeColors;
    underConstruction: BadgeColors;
    readyToMove: BadgeColors;
  };
  actionBar: string;
  /** Gradient overlay on photos, top → bottom */
  imageScrim: [string, string];
}

type TypeStyle = Pick<TextStyle, 'fontSize' | 'lineHeight' | 'fontWeight' | 'letterSpacing'> & {
  textTransform?: TextStyle['textTransform'];
};

export interface Direction {
  id: 'heritage' | 'clarity' | 'signature';
  name: string;
  summary: string;
  palette: Record<ColorScheme, Palette>;
  type: {
    display: TypeStyle;
    title: TypeStyle;
    body: TypeStyle;
    label: TypeStyle;
    caption: TypeStyle;
    price: TypeStyle;
  };
  radius: { sm: number; md: number; lg: number; pill: number };
  shadow: Record<ColorScheme, ViewStyle>;
  imagery: {
    /** Card photo height in dp */
    cardImageHeight: number;
    /** Text sits on the photo over a scrim (true) or below it (false) */
    textOnImage: boolean;
    /** Card photo inset inside the card padding (true) or edge-to-edge (false) */
    insetImage: boolean;
  };
  /** Logo variant shown on the header */
  headerLogo: 'on-dark' | 'on-light';
}
