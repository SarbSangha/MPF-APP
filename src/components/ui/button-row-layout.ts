/**
 * How a row of buttons lays out its labels, chosen from measured widths so nothing is ever cut:
 *
 * - inline:  icon + full label side by side (the usual look)
 * - stacked: icon above a short label ("Chat" for "WhatsApp"), for narrow phones / large text
 * - column:  each button on its own full-width line, the last resort (largest text on a small phone)
 *
 * One layout for the whole row, so the buttons always look alike.
 */
export type ButtonRowLayout = 'inline' | 'stacked' | 'column';

export interface ButtonRowMetrics {
  /** Width of the row (inside any padding) */
  width: number;
  gap: number;
  items: {
    /** Share of the row (flex grow) */
    flex: number;
    /** Rendered width of the full label */
    labelWidth: number;
    /** Rendered width of the short label (the full label when there is none) */
    shortLabelWidth: number;
  }[];
  /** Button padding at each side, inline and stacked */
  inlinePadding: number;
  stackedPadding: number;
  iconSize: number;
  iconGap: number;
}

/** Text widths are measured in fractions of a dp; keep a little room for rounding */
const SAFETY = 2;

/** The width each button gets in a row */
export function buttonWidths({
  width,
  gap,
  items,
}: Pick<ButtonRowMetrics, 'width' | 'gap' | 'items'>) {
  const total = items.reduce((sum, item) => sum + item.flex, 0) || 1;
  const free = Math.max(0, width - gap * (items.length - 1));
  return items.map((item) => (free * item.flex) / total);
}

export function chooseButtonRowLayout(metrics: ButtonRowMetrics): ButtonRowLayout {
  const widths = buttonWidths(metrics);
  const fits = (need: (item: ButtonRowMetrics['items'][number]) => number) =>
    metrics.items.every((item, i) => need(item) + SAFETY <= (widths[i] ?? 0));
  const { inlinePadding, stackedPadding, iconSize, iconGap } = metrics;
  if (fits((item) => inlinePadding * 2 + iconSize + iconGap + item.labelWidth)) return 'inline';
  if (fits((item) => stackedPadding * 2 + Math.max(iconSize, item.shortLabelWidth))) {
    return 'stacked';
  }
  return 'column';
}
