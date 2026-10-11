import { useCallback, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

import { Image } from './Image';
import { PriceTag } from './PriceTag';
import { Text } from './Text';

export interface ProjectHeroProps {
  /** Photo URLs, in order; an empty list shows the neutral placeholder */
  images: readonly string[];
  name: string;
  place?: string | null;
  /** Omit to leave the price to the content below (project detail shows it in key facts) */
  price?: string | null;
  /** Badges row (status, RERA) shown above the name */
  badges?: React.ReactNode;
  /** Back/share/save buttons over the photo */
  overlay?: React.ReactNode;
  /** Tapping a photo (opens the full-screen gallery) */
  onImagePress?: (index: number) => void;
  /** Spoken as "Photo 2 of 12, {name}. Double tap to open the gallery." */
  openGalleryHint?: string;
}

export const PROJECT_HERO_HEIGHT = 320;

/**
 * Project detail only (from Signature): full-width photo carousel under the status bar, with
 * name, place and price on a scrim and a photo counter. The scrim opacity is tested so white
 * text passes AA even over a white photo. Swipe for the next photo; tap to open the gallery.
 */
export function ProjectHero({
  images,
  name,
  place,
  price,
  badges,
  overlay,
  onImagePress,
  openGalleryHint,
}: ProjectHeroProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const height = PROJECT_HERO_HEIGHT + insets.top;
  const slides = images.length ? images : [null];

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const next = Math.round(event.nativeEvent.contentOffset.x / width);
      setIndex((current) => (current === next ? current : next));
    },
    [width],
  );

  return (
    <View style={{ height }}>
      <FlatList
        data={slides}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item, i) => `${i}-${item ?? 'placeholder'}`}
        onScroll={onScroll}
        scrollEventThrottle={32}
        initialNumToRender={1}
        windowSize={3}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        renderItem={({ item, index: i }) => (
          <Pressable
            onPress={item && onImagePress ? () => onImagePress(i) : undefined}
            disabled={!item || !onImagePress}
            accessibilityRole={item && onImagePress ? 'imagebutton' : 'image'}
            accessibilityLabel={`Photo ${i + 1} of ${slides.length}, ${name}`}
            accessibilityHint={item && onImagePress ? openGalleryHint : undefined}
            testID={`hero-photo-${i}`}
          >
            <Image uri={item} alt="" style={{ width, height }} />
          </Pressable>
        )}
      />
      {overlay ? (
        <View
          style={[
            styles.overlay,
            { top: insets.top + theme.spacing.xs, paddingHorizontal: theme.spacing.sm },
          ]}
        >
          {overlay}
        </View>
      ) : null}
      <View
        pointerEvents="box-none"
        style={[
          styles.scrim,
          {
            backgroundColor: theme.colors.photoScrim,
            padding: theme.spacing.lg,
            gap: theme.spacing.xs,
          },
        ]}
      >
        {badges ? <View style={[styles.badges, { gap: theme.spacing.sm }]}>{badges}</View> : null}
        <Text variant="title1" color="onPhoto" accessibilityRole="header" numberOfLines={2}>
          {name}
        </Text>
        {place ? (
          <Text variant="label" color="onPhoto" numberOfLines={1}>
            {place}
          </Text>
        ) : null}
        <View style={[styles.bottomRow, { paddingTop: theme.spacing.xs }]}>
          {price !== undefined ? (
            <PriceTag price={price} size="lg" label="Starting price" onPhoto />
          ) : (
            <View />
          )}
          {images.length > 1 ? (
            <Text
              variant="label"
              color="onPhoto"
              accessibilityLabel={`Photo ${index + 1} of ${images.length}`}
              testID="hero-counter"
            >
              {index + 1} / {images.length}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    zIndex: 1,
  },
  scrim: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  badges: { flexDirection: 'row', flexWrap: 'wrap' },
  bottomRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
});
