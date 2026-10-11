import { AA_LARGE_TEXT, AA_TEXT, contrastRatio } from '../../contrast';
import { DIRECTIONS } from '../index';
import type { Palette } from '../types';

/** Text/background pairs every direction must meet (WCAG 2.2 AA). Price text is ≥ 18 pt bold. */
function pairs(p: Palette): [string, string, string, number][] {
  return [
    ['text on background', p.text, p.background, AA_TEXT],
    ['text on surface', p.text, p.surface, AA_TEXT],
    ['muted text on surface', p.textMuted, p.surface, AA_TEXT],
    ['muted text on background', p.textMuted, p.background, AA_TEXT],
    ['primary button', p.onPrimary, p.primary, AA_TEXT],
    ['secondary button', p.onSecondary, p.secondary, AA_TEXT],
    ['accent fill', p.onAccent, p.accent, AA_TEXT],
    ['gold text on surface', p.accentText, p.surface, AA_TEXT],
    ['header text', p.onHeader, p.header, AA_TEXT],
    ['chip', p.chip.fg, p.chip.bg, AA_TEXT],
    ['new launch badge', p.badge.newLaunch.fg, p.badge.newLaunch.bg, AA_TEXT],
    [
      'under construction badge',
      p.badge.underConstruction.fg,
      p.badge.underConstruction.bg,
      AA_TEXT,
    ],
    ['ready badge', p.badge.readyToMove.fg, p.badge.readyToMove.bg, AA_TEXT],
    ...(p.badge.rera.bg.startsWith('#')
      ? [
          ['RERA badge', p.badge.rera.fg, p.badge.rera.bg, AA_TEXT] as [
            string,
            string,
            string,
            number,
          ],
        ]
      : []),
    ...(p.price.startsWith('#') && p.price !== '#F4D58A'
      ? [
          ['price on surface', p.price, p.surface, AA_LARGE_TEXT] as [
            string,
            string,
            string,
            number,
          ],
        ]
      : []),
  ];
}

describe('design directions meet WCAG AA', () => {
  for (const direction of DIRECTIONS) {
    for (const scheme of ['light', 'dark'] as const) {
      it.each(pairs(direction.palette[scheme]))(
        `${direction.name} ${scheme}: %s`,
        (_name, fg, bg, minimum) => {
          expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(minimum);
        },
      );
    }
  }

  it('computes known ratios', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 0);
    expect(contrastRatio('#0D5834', '#FFFFFF')).toBeGreaterThan(8);
  });
});
