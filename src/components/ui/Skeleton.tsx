import { useEffect } from 'react';
import { View, type DimensionValue, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/theme';

export interface SkeletonProps {
  width?: DimensionValue;
  height?: number;
  /** Width ÷ height, for blocks shaped like an image (overrides `height`) */
  aspectRatio?: number;
  radius?: 'sm' | 'md' | 'lg' | 'pill';
  style?: ViewStyle;
}

/**
 * Placeholder block in the shape of the content that's loading. Pulses gently; static when the
 * user has "Reduce motion" on. Hidden from screen readers (wrap groups in <SkeletonGroup>).
 */
export function Skeleton({
  width = '100%',
  height = 16,
  aspectRatio,
  radius = 'sm',
  style,
}: SkeletonProps) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    pulse.value = withRepeat(withTiming(1, { duration: 900 }), -1, true);
    return () => cancelAnimation(pulse);
  }, [pulse, reduceMotion]);

  const animated = useAnimatedStyle(() => ({ opacity: 1 - pulse.value * 0.45 }));

  return (
    <Animated.View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[
        {
          width,
          ...(aspectRatio ? { aspectRatio } : { height }),
          borderRadius: theme.radius[radius],
          backgroundColor: theme.colors.skeleton,
        },
        animated,
        style,
      ]}
    />
  );
}

/** Announces one "Loading" for a group of skeleton blocks. */
export function SkeletonGroup({
  children,
  label = 'Loading',
}: {
  children: React.ReactNode;
  label?: string;
}) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label}>
      {children}
    </View>
  );
}
