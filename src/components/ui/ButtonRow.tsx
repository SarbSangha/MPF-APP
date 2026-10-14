import { useCallback, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { useTheme } from '@/theme';

import { BUTTON_ICON_SIZE, Button, type ButtonProps } from './Button';
import { chooseButtonRowLayout, type ButtonRowLayout } from './button-row-layout';
import { Text } from './Text';

export interface ButtonRowItem extends Omit<ButtonProps, 'layout' | 'dense' | 'fullWidth'> {
  key: string;
  /** Shown when the full label doesn't fit ("Chat" for "WhatsApp"); full label otherwise */
  shortLabel?: string;
  /** Share of the row; equal by default. Larger = wider (e.g. Enquire) */
  flex?: number;
}

export interface ButtonRowProps {
  items: ButtonRowItem[];
  testID?: string;
}

/**
 * Buttons side by side that never cut or overflow their labels. It measures the labels at the
 * current width and font size, then shows them all inline (icon + label), all stacked (icon above
 * a short label) or, as a last resort, one per line (button-row-layout.ts). Screen readers always
 * get the full label (or the item's accessibilityLabel).
 */
export function ButtonRow({ items, testID }: ButtonRowProps) {
  const theme = useTheme();
  const gap = theme.spacing.sm;
  const [width, setWidth] = useState(0);
  const [labels, setLabels] = useState<Record<string, number>>({});

  const measure = useCallback(
    (id: string) => (event: LayoutChangeEvent) => {
      const value = event.nativeEvent.layout.width;
      setLabels((current) => (current[id] === value ? current : { ...current, [id]: value }));
    },
    [],
  );

  const measured =
    width > 0 &&
    items.every(
      (item) =>
        labels[`${item.key}:full`] !== undefined &&
        (!item.shortLabel || labels[`${item.key}:short`] !== undefined),
    );
  // Until measured (one frame), stacked is the safe middle
  const layout: ButtonRowLayout = measured
    ? chooseButtonRowLayout({
        width,
        gap,
        items: items.map((item) => ({
          flex: item.flex ?? 1,
          labelWidth: labels[`${item.key}:full`] ?? 0,
          shortLabelWidth: labels[`${item.key}:${item.shortLabel ? 'short' : 'full'}`] ?? 0,
        })),
        inlinePadding: theme.spacing.sm,
        stackedPadding: theme.spacing.sm,
        iconSize: BUTTON_ICON_SIZE,
        iconGap: theme.spacing.sm,
      })
    : 'stacked';

  return (
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[layout === 'column' ? styles.column : styles.row, { gap }]}
      testID={testID}
    >
      {/* Invisible copies of every label, measured at their natural width */}
      <View
        style={styles.measure}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {items.flatMap((item) =>
          [
            ['full', item.label] as const,
            ...(item.shortLabel ? [['short', item.shortLabel] as const] : []),
          ].map(([kind, text]) => (
            <View key={`${item.key}:${kind}`} style={styles.measureItem}>
              <Text
                variant="button"
                numberOfLines={1}
                onLayout={measure(`${item.key}:${kind}`)}
                testID={testID ? `${testID}-measure-${item.key}-${kind}` : undefined}
              >
                {text}
              </Text>
            </View>
          )),
        )}
      </View>
      {items.map(({ key, shortLabel, flex = 1, label, accessibilityLabel, ...button }) => (
        <View key={key} style={layout === 'column' ? null : { flex }}>
          <Button
            {...button}
            label={layout === 'stacked' && shortLabel ? shortLabel : label}
            accessibilityLabel={accessibilityLabel ?? label}
            layout={layout === 'stacked' ? 'stacked' : 'inline'}
            dense={layout !== 'column'}
            fullWidth
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'stretch' },
  column: { flexDirection: 'column' },
  // Spans the row, so each label is measured against the full row width, never squeezed
  measure: { position: 'absolute', left: 0, right: 0, top: 0, opacity: 0 },
  measureItem: { position: 'absolute', left: 0, top: 0 },
});
