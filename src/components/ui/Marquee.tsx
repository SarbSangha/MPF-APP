import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import {
  AccessibilityInfo,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type ViewStyle,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { useTheme } from '@/theme';

import { Icon } from './Icon';

export interface MarqueeProps<T> {
  data: readonly T[];
  renderItem: (item: T) => ReactElement;
  keyExtractor: (item: T) => string;
  /** Names the row for screen readers, e.g. "Top developers" */
  accessibilityLabel: string;
  pauseLabel?: string;
  playLabel?: string;
  /** dp per second */
  speed?: number;
  /** False while the screen isn't the one shown (another screen or tab on top): it stops */
  active?: boolean;
  /**
   * Items bob up and down by this many dp as they pass, like the website's city strip. The bob
   * follows the scroll, so it stops whenever the strip does. Assumes items of equal width.
   */
  wave?: number;
  testID?: string;
}

/** Slow enough to read a logo and tap it while it moves */
const DEFAULT_SPEED = 32;

/** How often it checks whether it's on screen (it only moves while it is) */
const VISIBILITY_CHECK_MS = 500;

/**
 * Whether any of the view is inside the window. A looping animation that keeps running off screen
 * wastes battery, and Android never reports the app as idle while it runs, which stalls UI
 * Automator / Maestro on the whole screen.
 */
function useOnScreen(view: React.RefObject<View | null>, enabled: boolean): boolean {
  const { height } = useWindowDimensions();
  const [onScreen, setOnScreen] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const check = () =>
      view.current?.measureInWindow((_x, y, _width, viewHeight) =>
        setOnScreen(viewHeight > 0 && y < height && y + viewHeight > 0),
      );
    check();
    const timer = setInterval(check, VISIBILITY_CHECK_MS);
    return () => clearInterval(timer);
  }, [view, enabled, height]);
  return enabled && onScreen;
}

/** Whether TalkBack / VoiceOver is on (and stays in step when it's switched). */
function useScreenReader(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isScreenReaderEnabled().then((value) => mounted && setOn(value));
    const subscription = AccessibilityInfo.addEventListener('screenReaderChanged', setOn);
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);
  return on;
}

/**
 * A row that scrolls by itself, round and round (the website's Top Developers strip). The items
 * are drawn twice so the loop has no gap; screen readers only get the first copy.
 * - A pause/play button stops it (moving content needs one: WCAG 2.2.2), and it holds still while
 *   a finger is on it, so an item can be tapped.
 * - With "Reduce motion" / "Remove animations" on, or a screen reader running, it's an ordinary
 *   row scrolled by hand.
 * - It only moves while it's on screen and `active` (see useOnScreen).
 */
export function Marquee<T>({
  data,
  renderItem,
  keyExtractor,
  accessibilityLabel,
  pauseLabel = 'Pause scrolling',
  playLabel = 'Resume scrolling',
  speed = DEFAULT_SPEED,
  active = true,
  wave = 0,
  testID,
}: MarqueeProps<T>) {
  const theme = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const screenReader = useScreenReader();
  const still = reduceMotion || screenReader;
  const [setWidth, setSetWidth] = useState(0);
  const [paused, setPaused] = useState(false);
  const [touching, setTouching] = useState(false);
  const offset = useSharedValue(0);
  const strip = useRef<View>(null);
  const onScreen = useOnScreen(strip, active && !still);
  const moving = onScreen && !paused && !touching && setWidth > 0;

  const start = useCallback(() => {
    const lap = (setWidth / speed) * 1000;
    const linear = { easing: Easing.linear };
    // From wherever it stopped to the end of the first copy, then whole laps from 0
    const from = offset.get() % setWidth;
    offset.set(
      withSequence(
        withTiming(-setWidth, { ...linear, duration: ((setWidth + from) / setWidth) * lap }),
        withTiming(0, { duration: 0 }),
        withRepeat(
          withSequence(
            withTiming(-setWidth, { ...linear, duration: lap }),
            withTiming(0, { duration: 0 }),
          ),
          -1,
        ),
      ),
    );
  }, [offset, setWidth, speed]);

  useEffect(() => {
    if (!moving) return;
    start();
    return () => cancelAnimation(offset);
  }, [moving, start, offset]);

  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: offset.get() }] }));

  const stride = data.length ? setWidth / data.length : 0;
  const items = (copy: number, moves = false) =>
    data.map((item, index) =>
      moves && wave > 0 ? (
        <WaveItem
          key={`${copy}-${keyExtractor(item)}`}
          offset={offset}
          x={(copy * data.length + index) * stride}
          amplitude={wave}
          wavelength={windowWidth}
          style={{ marginRight: theme.spacing.sm }}
        >
          {renderItem(item)}
        </WaveItem>
      ) : (
        <View key={`${copy}-${keyExtractor(item)}`} style={{ marginRight: theme.spacing.sm }}>
          {renderItem(item)}
        </View>
      ),
    );

  if (still) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityLabel={accessibilityLabel}
        contentContainerStyle={{ paddingHorizontal: theme.layout.screenPadding }}
        testID={testID}
      >
        {items(0)}
      </ScrollView>
    );
  }

  return (
    <View style={{ gap: theme.spacing.sm }} testID={testID}>
      <View
        ref={strip}
        // Room above and below for the bob, so nothing is clipped
        style={[styles.clip, wave > 0 && { paddingVertical: wave }]}
        accessibilityLabel={accessibilityLabel}
        onTouchStart={() => setTouching(true)}
        onTouchEnd={() => setTouching(false)}
        onTouchCancel={() => setTouching(false)}
      >
        <Animated.View style={[styles.row, slide]}>
          <View
            style={styles.row}
            onLayout={(event: LayoutChangeEvent) => setSetWidth(event.nativeEvent.layout.width)}
          >
            {items(0, true)}
          </View>
          {/* The loop's second copy: seen, not read */}
          <View
            style={styles.row}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
          >
            {items(1, true)}
          </View>
        </Animated.View>
      </View>
      <View style={[styles.controls, { paddingHorizontal: theme.layout.screenPadding }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={paused ? playLabel : pauseLabel}
          onPress={() => setPaused((value) => !value)}
          testID={testID && `${testID}-toggle`}
          style={({ pressed }) => [
            styles.center,
            {
              width: theme.layout.minTouch,
              height: theme.layout.minTouch,
              borderRadius: theme.radius.pill,
              backgroundColor: pressed ? theme.colors.surfacePressed : 'transparent',
            },
          ]}
        >
          <Icon
            name={paused ? 'play-circle-outline' : 'pause-circle-outline'}
            size={24}
            color="textMuted"
          />
        </Pressable>
      </View>
    </View>
  );
}

/** One item of a waving strip: its height follows a sine of where it is on screen. */
function WaveItem({
  offset,
  x,
  amplitude,
  wavelength,
  style,
  children,
}: {
  offset: SharedValue<number>;
  x: number;
  amplitude: number;
  wavelength: number;
  style: ViewStyle;
  children: ReactElement;
}) {
  const bob = useAnimatedStyle(() => ({
    transform: [
      { translateY: amplitude * Math.sin(((x + offset.get()) / wavelength) * 2 * Math.PI) },
    ],
  }));
  return <Animated.View style={[style, bob]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'stretch' },
  controls: { flexDirection: 'row', justifyContent: 'flex-end' },
  center: { alignItems: 'center', justifyContent: 'center' },
});
