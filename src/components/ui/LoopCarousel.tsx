import { useRef, type ReactElement } from 'react';
import { ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { useTheme } from '@/theme';

export interface LoopCarouselProps<T> {
  data: readonly T[];
  renderItem: (item: T) => ReactElement;
  keyExtractor: (item: T) => string;
  /** Every item is this wide (dp); the row snaps item by item */
  itemWidth: number;
  /** Names the row for screen readers, e.g. "What our clients say" */
  accessibilityLabel: string;
  testID?: string;
}

/**
 * A row the reader swipes by hand that never ends: after the last item comes the first again, in
 * both directions (the website's client-stories slider wraps the same way). Nothing moves by
 * itself.
 *
 * The items are drawn three times; the reader starts on the middle copy, and whenever a swipe
 * settles on an outer copy the row jumps, unseen, to the same item in the middle one. Screen
 * readers only get the middle copy, so each item is read once.
 */
export function LoopCarousel<T>({
  data,
  renderItem,
  keyExtractor,
  itemWidth,
  accessibilityLabel,
  testID,
}: LoopCarouselProps<T>) {
  const theme = useTheme();
  const gap = theme.spacing.md;
  const stride = itemWidth + gap;
  const setWidth = stride * data.length;
  const row = useRef<ScrollView>(null);
  // One item: nothing to loop through
  const loops = data.length > 1;

  const recenter = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = event.nativeEvent.contentOffset.x;
    if (x < setWidth * 0.5) row.current?.scrollTo({ x: x + setWidth, animated: false });
    else if (x >= setWidth * 1.5) row.current?.scrollTo({ x: x - setWidth, animated: false });
  };

  const copy = (index: number) => (
    <View
      key={index}
      style={{ flexDirection: 'row', gap }}
      // The outer copies are only there to scroll into: seen, not read
      importantForAccessibility={index === 1 ? 'auto' : 'no-hide-descendants'}
      accessibilityElementsHidden={index !== 1}
    >
      {data.map((item) => (
        <View key={`${index}-${keyExtractor(item)}`} style={{ width: itemWidth }}>
          {renderItem(item)}
        </View>
      ))}
    </View>
  );

  return (
    <ScrollView
      ref={row}
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel={accessibilityLabel}
      contentContainerStyle={{ paddingHorizontal: theme.layout.screenPadding, gap }}
      snapToInterval={stride}
      decelerationRate="fast"
      contentOffset={loops ? { x: setWidth, y: 0 } : undefined}
      onMomentumScrollEnd={loops ? recenter : undefined}
      testID={testID}
    >
      {loops ? [0, 1, 2].map(copy) : copy(1)}
    </ScrollView>
  );
}
