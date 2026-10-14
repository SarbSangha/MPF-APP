import { fireEvent, renderWithProviders, screen } from '@/test-utils/render';
import { spacing } from '@/theme/tokens';

import { buttonWidths, chooseButtonRowLayout } from '../button-row-layout';
import { StickyActionBar } from '../StickyActionBar';

/**
 * Label widths as the phone would measure them. Inter SemiBold 15 sp averages under 0.62 em per
 * character, so this errs on the wide side; font scale 2 is the largest the app lays out for.
 */
const textWidth = (text: string, fontScale: number) => text.length * 15 * fontScale * 0.62;

/** The bar's row: screen width minus the bar's side padding */
const rowWidth = (screenDp: number) => screenDp - spacing.md * 2;

const LABELS: Record<'call' | 'whatsapp' | 'enquire', { full: string; short?: string }> = {
  call: { full: 'Call' },
  whatsapp: { full: 'WhatsApp', short: 'Chat' },
  enquire: { full: 'Enquire' },
};

/** Render the bar and feed it the layout a phone of this width and font scale would report */
function renderBar(screenDp: number, fontScale: number) {
  renderWithProviders(
    <StickyActionBar onCall={jest.fn()} onWhatsApp={jest.fn()} onEnquire={jest.fn()} />,
  );
  fireEvent(screen.getByTestId('sticky-action-row'), 'layout', {
    nativeEvent: { layout: { width: rowWidth(screenDp), height: 64, x: 0, y: 0 } },
  });
  for (const [key, labels] of Object.entries(LABELS)) {
    for (const [kind, text] of Object.entries(labels)) {
      fireEvent(
        screen.getByTestId(`sticky-action-row-measure-${key}-${kind}`, {
          includeHiddenElements: true,
        }),
        'layout',
        { nativeEvent: { layout: { width: textWidth(text, fontScale), height: 20, x: 0, y: 0 } } },
      );
    }
  }
}

/** The label each button shows, and whether it sits beside or above its icon */
function shown() {
  return (['call', 'whatsapp', 'enquire'] as const).map((key) => {
    const button = screen.getByTestId(`action-${key}`);
    const { full, short } = LABELS[key];
    const visible = short ? [full, short] : [full];
    const label = visible.find((text) =>
      screen.queryAllByText(text).some((node) => button.findAll((n) => n === node).length > 0),
    );
    return { key, label };
  });
}

/** inline / stacked / column, read from what is on screen */
function layoutOf() {
  const row = [screen.getByTestId('sticky-action-row').props.style].flat(3);
  if (row.some((style: { flexDirection?: string } | null) => style?.flexDirection === 'column')) {
    return 'column';
  }
  return shown()[1]?.label === 'Chat' ? 'stacked' : 'inline';
}

describe('StickyActionBar never cuts a label', () => {
  it.each([
    [320, 2],
    [360, 2],
    [360, 1.3],
    [360, 1],
    [411, 1],
    [600, 1],
  ])('%i dp at font scale %s: every label fits whole inside its button', (screenDp, fontScale) => {
    renderBar(screenDp, fontScale);
    const layout = layoutOf();
    const labels = shown();
    expect(labels.every(({ label }) => label)).toBe(true);
    const row = rowWidth(screenDp);
    const widths =
      layout === 'column'
        ? [row, row, row]
        : buttonWidths({
            width: row,
            gap: spacing.sm,
            items: [1, 1, 1.4].map((flex) => ({ flex, labelWidth: 0, shortLabelWidth: 0 })),
          });
    // Call and WhatsApp equal; Enquire wider but not squeezing them
    if (layout !== 'column') {
      expect(widths[0]).toBe(widths[1]);
      expect(widths[2]).toBeGreaterThan(widths[0]!);
    }
    const padding = layout === 'column' ? spacing.lg : spacing.sm;
    labels.forEach(({ label }, i) => {
      const text = textWidth(label ?? '', fontScale);
      const need =
        layout === 'stacked'
          ? padding * 2 + Math.max(20, text)
          : padding * 2 + 20 + spacing.sm + text;
      expect(need).toBeLessThanOrEqual(widths[i]!);
    });
  });

  it('360 dp: short labels with the icon above; wide screens: full labels beside it', () => {
    renderBar(360, 1);
    expect(layoutOf()).toBe('stacked');
    expect(shown().map((item) => item.label)).toEqual(['Call', 'Chat', 'Enquire']);
    screen.unmount();
    renderBar(600, 1);
    expect(layoutOf()).toBe('inline');
    expect(shown().map((item) => item.label)).toEqual(['Call', 'WhatsApp', 'Enquire']);
  });

  it('320 dp at the largest font: one button per line, full labels', () => {
    renderBar(320, 2);
    expect(shown().map((item) => item.label)).toEqual(['Call', 'WhatsApp', 'Enquire']);
  });

  it('screen readers always hear the full labels', () => {
    renderBar(360, 2);
    expect(screen.getByLabelText('Chat on WhatsApp')).toBeOnTheScreen();
    expect(screen.getByLabelText('Call')).toBeOnTheScreen();
    expect(screen.getByLabelText('Enquire')).toBeOnTheScreen();
  });

  it('buttons stay at least 48 dp tall', () => {
    renderBar(360, 2);
    const style = [screen.getByTestId('action-whatsapp').props.style].flat(3);
    expect(Math.max(...style.map((s: { minHeight?: number } | null) => s?.minHeight ?? 0))).toBe(
      48,
    );
  });
});

describe('chooseButtonRowLayout', () => {
  const base = { gap: 8, inlinePadding: 8, stackedPadding: 8, iconSize: 20, iconGap: 8 };
  const item = (labelWidth: number, shortLabelWidth = labelWidth) => ({
    flex: 1,
    labelWidth,
    shortLabelWidth,
  });

  it('inline when icon + label fit', () => {
    expect(chooseButtonRowLayout({ ...base, width: 308, items: [item(60), item(80)] })).toBe(
      'inline',
    );
  });

  it('stacked when only the short labels fit', () => {
    expect(chooseButtonRowLayout({ ...base, width: 168, items: [item(60), item(120, 50)] })).toBe(
      'stacked',
    );
  });

  it('column when not even the short labels fit', () => {
    expect(chooseButtonRowLayout({ ...base, width: 100, items: [item(60), item(120, 70)] })).toBe(
      'column',
    );
  });

  it('one layout for the whole row: one long label stacks them all', () => {
    expect(chooseButtonRowLayout({ ...base, width: 308, items: [item(20), item(140, 40)] })).toBe(
      'stacked',
    );
  });
});
