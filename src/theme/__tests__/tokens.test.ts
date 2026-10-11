import { darkColors, lightColors, PHOTO_SCRIM_OPACITY, type ColorTokens } from '../colors';
import { AA_LARGE_TEXT, AA_TEXT, contrastRatio } from '../contrast';
import { radius, spacing } from '../tokens';

type Pair = [name: string, fg: string, bg: string, minimum: number];

function pairs(c: ColorTokens): Pair[] {
  const badge = (name: string, b: { fg: string; bg: string }): Pair => [name, b.fg, b.bg, AA_TEXT];
  return [
    ['text on background', c.text, c.background, AA_TEXT],
    ['text on surface', c.text, c.surface, AA_TEXT],
    ['text on surfaceAlt', c.text, c.surfaceAlt, AA_TEXT],
    ['muted on surface', c.textMuted, c.surface, AA_TEXT],
    ['muted on background', c.textMuted, c.background, AA_TEXT],
    ['subtle on surface', c.textSubtle, c.surface, AA_TEXT],
    ['subtle on background', c.textSubtle, c.background, AA_TEXT],
    ['primary button', c.onPrimary, c.primary, AA_TEXT],
    ['primary pressed', c.onPrimary, c.primaryPressed, AA_TEXT],
    ['primary soft', c.onPrimarySoft, c.primarySoft, AA_TEXT],
    ['primary as text on surface', c.primary, c.surface, AA_TEXT],
    ['accent (Enquire) button', c.onAccent, c.accent, AA_TEXT],
    ['accent pressed', c.onAccent, c.accentPressed, AA_TEXT],
    ['gold text on surface', c.accentText, c.surface, AA_TEXT],
    ['header title', c.onHeader, c.header, AA_TEXT],
    ['header muted', c.onHeaderMuted, c.header, AA_TEXT],
    ['danger button', c.onDanger, c.danger, AA_TEXT],
    ['danger soft', c.onDangerSoft, c.dangerSoft, AA_TEXT],
    ['price on surface', c.price, c.surface, AA_TEXT],
    ['tab active', c.tabActive, c.tabBar, AA_LARGE_TEXT],
    ['tab inactive', c.tabInactive, c.tabBar, AA_TEXT],
    badge('chip', c.chip),
    badge('chip selected', c.chipSelected),
    badge('RERA badge', c.badge.rera),
    badge('new launch badge', c.badge.newLaunch),
    badge('under construction badge', c.badge.underConstruction),
    badge('ready to move badge', c.badge.readyToMove),
    badge('ultra luxury badge', c.badge.ultraLuxury),
    badge('neutral badge', c.badge.neutral),
  ];
}

/** Composite of the scrim over a pure-white photo, the worst case for white text. */
function scrimOverWhite(): string {
  const channel = Math.round(255 * (1 - PHOTO_SCRIM_OPACITY));
  const hex = channel.toString(16).padStart(2, '0');
  return `#${hex}${hex}${hex}`;
}

describe('colour tokens meet WCAG 2.2 AA', () => {
  describe.each([
    ['light', lightColors],
    ['dark', darkColors],
  ])('%s', (_scheme, colors) => {
    it.each(pairs(colors))('%s', (_name, fg, bg, minimum) => {
      expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(minimum);
    });

    it('white text on the photo scrim, even over a white photo', () => {
      expect(contrastRatio(colors.onPhoto, scrimOverWhite())).toBeGreaterThanOrEqual(AA_TEXT);
    });

    it('gallery counter and close button on the viewer background', () => {
      expect(contrastRatio(colors.onPhoto, colors.galleryBackground)).toBeGreaterThanOrEqual(
        AA_TEXT,
      );
    });

    it('gold price on the photo scrim (large text)', () => {
      expect(contrastRatio(colors.onPhotoPrice, scrimOverWhite())).toBeGreaterThanOrEqual(
        AA_LARGE_TEXT,
      );
    });
  });
});

describe('4 pt grid', () => {
  it('spacing and radii are multiples of 4 (2 allowed for hairline gaps)', () => {
    for (const value of [...Object.values(spacing), ...Object.values(radius)]) {
      if (value === 999 || value === 2) continue;
      expect(value % 4).toBe(0);
    }
  });
});
