/**
 * Final colour tokens (Sprint 0 choice: B · Clarity base, Heritage header + gold Enquire,
 * Signature photo hero on project detail). See docs/design/system.md.
 *
 * Every text/background pair is tested for WCAG AA in __tests__/tokens.test.ts.
 * Components use these tokens only — never hex values.
 */
export interface BadgeColors {
  bg: string;
  fg: string;
}

export interface ColorTokens {
  // Canvas
  background: string;
  surface: string;
  surfaceAlt: string;
  surfacePressed: string;
  border: string;
  borderStrong: string;

  // Text
  text: string;
  textMuted: string;
  textSubtle: string;
  textInverse: string;

  // Actions — green is only for actions
  primary: string;
  onPrimary: string;
  primaryPressed: string;
  primarySoft: string;
  onPrimarySoft: string;
  /** Gold: the main "Enquire" call to action */
  accent: string;
  onAccent: string;
  accentPressed: string;
  /** Gold-family text that passes AA on surface */
  accentText: string;

  // Brand header (Heritage)
  header: string;
  onHeader: string;
  onHeaderMuted: string;

  // Feedback
  danger: string;
  onDanger: string;
  dangerSoft: string;
  onDangerSoft: string;
  success: string;

  // Data
  price: string;
  chip: BadgeColors;
  chipSelected: BadgeColors;
  badge: {
    rera: BadgeColors;
    newLaunch: BadgeColors;
    underConstruction: BadgeColors;
    readyToMove: BadgeColors;
    ultraLuxury: BadgeColors;
    neutral: BadgeColors;
  };

  // Overlays
  /** Over photos (project hero, gallery). Opacity chosen so white text passes AA on any photo. */
  photoScrim: string;
  /** Text on photoScrim */
  onPhoto: string;
  /** Gold price on photoScrim (large text) */
  onPhotoPrice: string;
  backdrop: string;
  /** Full-screen photo viewer background (both schemes) */
  galleryBackground: string;
  skeleton: string;
  skeletonHighlight: string;
  focus: string;

  // Navigation
  tabBar: string;
  tabActive: string;
  tabInactive: string;
}

/** Scrim opacity over photos; tested against a pure-white photo (worst case). */
export const PHOTO_SCRIM_OPACITY = 0.62;

export const lightColors: ColorTokens = {
  background: '#F5F6F6',
  surface: '#FFFFFF',
  surfaceAlt: '#EEF1F0',
  surfacePressed: '#E5E9E7',
  border: '#E3E6E8',
  borderStrong: '#C3C9CE',

  text: '#111827',
  textMuted: '#4B5563',
  textSubtle: '#5F6670',
  textInverse: '#FFFFFF',

  primary: '#0D5834',
  onPrimary: '#FFFFFF',
  primaryPressed: '#0A4529',
  primarySoft: '#E8F2EC',
  onPrimarySoft: '#0D5834',
  accent: '#C9A24D',
  onAccent: '#111827',
  accentPressed: '#B58F3D',
  accentText: '#7A5C14',

  header: '#0D5834',
  onHeader: '#FFFFFF',
  onHeaderMuted: '#D3E6DA',

  danger: '#B42318',
  onDanger: '#FFFFFF',
  dangerSoft: '#FEECEB',
  onDangerSoft: '#912018',
  success: '#0B7A3E',

  price: '#111827',
  chip: { bg: '#EEF1F0', fg: '#111827' },
  chipSelected: { bg: '#0D5834', fg: '#FFFFFF' },
  badge: {
    rera: { bg: '#E8F2EC', fg: '#0D5834' },
    newLaunch: { bg: '#FAF0D7', fg: '#6B4F0F' },
    underConstruction: { bg: '#FDEBD8', fg: '#8A3B00' },
    readyToMove: { bg: '#E3F2E7', fg: '#0B5130' },
    ultraLuxury: { bg: '#1F2937', fg: '#F4D58A' },
    neutral: { bg: '#EEF1F0', fg: '#374151' },
  },

  photoScrim: `rgba(0,0,0,${PHOTO_SCRIM_OPACITY})`,
  onPhoto: '#FFFFFF',
  onPhotoPrice: '#F4D58A',
  backdrop: 'rgba(0,0,0,0.45)',
  galleryBackground: '#000000',
  skeleton: '#E4E8E9',
  skeletonHighlight: '#F1F3F4',
  focus: '#0D5834',

  tabBar: '#FFFFFF',
  tabActive: '#0D5834',
  tabInactive: '#5F6670',
};

export const darkColors: ColorTokens = {
  background: '#0B0F0E',
  surface: '#151A19',
  surfaceAlt: '#1E2523',
  surfacePressed: '#26302D',
  border: '#2A3230',
  borderStrong: '#3D4845',

  text: '#F3F4F6',
  textMuted: '#A3ABB5',
  textSubtle: '#959DA7',
  textInverse: '#111827',

  primary: '#5DBA7D',
  onPrimary: '#04140A',
  primaryPressed: '#4CA86B',
  primarySoft: '#1D2E25',
  onPrimarySoft: '#A8DDB6',
  accent: '#D2AE5C',
  onAccent: '#17130A',
  accentPressed: '#BF9B4A',
  accentText: '#E0C27E',

  header: '#0B2E1F',
  onHeader: '#F3F4F6',
  onHeaderMuted: '#B9CDBF',

  danger: '#F97066',
  onDanger: '#1A0505',
  dangerSoft: '#3A1715',
  onDangerSoft: '#FDA29B',
  success: '#5DBA7D',

  price: '#F3F4F6',
  chip: { bg: '#1E2523', fg: '#F3F4F6' },
  chipSelected: { bg: '#5DBA7D', fg: '#04140A' },
  badge: {
    rera: { bg: '#1D2E25', fg: '#A8DDB6' },
    newLaunch: { bg: '#3A3017', fg: '#F0D58E' },
    underConstruction: { bg: '#3D2614', fg: '#FFC896' },
    readyToMove: { bg: '#173524', fg: '#9BE0B1' },
    ultraLuxury: { bg: '#3A3017', fg: '#F4D58A' },
    neutral: { bg: '#1E2523', fg: '#D1D5DB' },
  },

  photoScrim: `rgba(0,0,0,${PHOTO_SCRIM_OPACITY})`,
  onPhoto: '#FFFFFF',
  onPhotoPrice: '#F4D58A',
  backdrop: 'rgba(0,0,0,0.6)',
  galleryBackground: '#000000',
  skeleton: '#222A28',
  skeletonHighlight: '#2C3532',
  focus: '#5DBA7D',

  tabBar: '#151A19',
  tabActive: '#5DBA7D',
  tabInactive: '#959DA7',
};
