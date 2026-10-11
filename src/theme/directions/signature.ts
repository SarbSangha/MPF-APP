import type { Direction } from './types';

/**
 * C — Signature. Image-led and expressive: large photos with the name and price set on a
 * dark scrim, generous rounded corners, pill chips, gold price. Feels like a luxury
 * brochure; strongest in dark mode.
 */
export const signature: Direction = {
  id: 'signature',
  name: 'Signature',
  summary: 'Image-led: big photos, text on a scrim, pill chips, generous curves.',
  palette: {
    light: {
      background: '#FFFFFF',
      surface: '#FFFFFF',
      surfaceAlt: '#F0F5F1',
      text: '#0F1A14',
      textMuted: '#4E5D54',
      border: '#DDE6E0',
      // Gold, so Enquire stands out on the green action bar
      primary: '#C9A24D',
      onPrimary: '#14110A',
      secondary: '#F0F5F1',
      onSecondary: '#0D5834',
      accent: '#C9A24D',
      onAccent: '#14110A',
      accentText: '#7D5E14',
      price: '#F4D58A',
      header: '#0D5834',
      onHeader: '#FFFFFF',
      chip: { bg: '#F0F5F1', fg: '#0F1A14' },
      badge: {
        rera: { bg: 'rgba(255,255,255,0.92)', fg: '#0D5834' },
        newLaunch: { bg: '#C9A24D', fg: '#14110A' },
        underConstruction: { bg: '#FFE2C2', fg: '#7A3500' },
        readyToMove: { bg: '#0D5834', fg: '#FFFFFF' },
      },
      actionBar: '#0D5834',
      imageScrim: ['rgba(0,0,0,0.05)', 'rgba(0,0,0,0.78)'],
    },
    dark: {
      background: '#07100C',
      surface: '#0F1D16',
      surfaceAlt: '#172A20',
      text: '#F1F5F2',
      textMuted: '#A7B6AC',
      border: '#22382B',
      primary: '#D2AE5C',
      onPrimary: '#14110A',
      secondary: '#172A20',
      onSecondary: '#F1F5F2',
      accent: '#D2AE5C',
      onAccent: '#14110A',
      accentText: '#E3C682',
      price: '#F4D58A',
      header: '#07100C',
      onHeader: '#F1F5F2',
      chip: { bg: '#172A20', fg: '#F1F5F2' },
      badge: {
        rera: { bg: 'rgba(15,29,22,0.92)', fg: '#A8DDB6' },
        newLaunch: { bg: '#D2AE5C', fg: '#14110A' },
        underConstruction: { bg: '#4A2F12', fg: '#FFD3A1' },
        readyToMove: { bg: '#2F7A52', fg: '#FFFFFF' },
      },
      actionBar: '#0F1D16',
      imageScrim: ['rgba(0,0,0,0.05)', 'rgba(0,0,0,0.82)'],
    },
  },
  type: {
    display: { fontSize: 28, lineHeight: 34, fontWeight: '800', letterSpacing: -0.3 },
    title: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
    body: { fontSize: 15, lineHeight: 22, fontWeight: '400' },
    label: { fontSize: 12, lineHeight: 16, fontWeight: '700', letterSpacing: 0.3 },
    caption: { fontSize: 13, lineHeight: 18, fontWeight: '500' },
    price: { fontSize: 22, lineHeight: 28, fontWeight: '800' },
  },
  radius: { sm: 10, md: 20, lg: 28, pill: 999 },
  shadow: {
    light: {
      shadowColor: '#0D2A1C',
      shadowOpacity: 0.18,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 8 },
      elevation: 6,
    },
    dark: { elevation: 0 },
  },
  imagery: { cardImageHeight: 230, textOnImage: true, insetImage: false },
  headerLogo: 'on-dark',
};
