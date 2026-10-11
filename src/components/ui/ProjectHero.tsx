import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

import { Image } from './Image';
import { PriceTag } from './PriceTag';
import { Text } from './Text';

export interface ProjectHeroProps {
  imageUri: string | null;
  name: string;
  place?: string | null;
  price: string | null | undefined;
  /** Gallery size, shown as a chip */
  photoCount?: number;
  /** Badges row (status, RERA) shown at the top of the photo */
  badges?: React.ReactNode;
  /** Back/share/save buttons over the photo */
  overlay?: React.ReactNode;
}

export const PROJECT_HERO_HEIGHT = 320;

/**
 * Project detail only (from Signature): full-width photo under the status bar, with name, place
 * and price on a scrim. The scrim opacity is tested so white text passes AA even over a white photo.
 */
export function ProjectHero({
  imageUri,
  name,
  place,
  price,
  photoCount,
  badges,
  overlay,
}: ProjectHeroProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={{ height: PROJECT_HERO_HEIGHT + insets.top }}>
      <Image uri={imageUri} alt={`Photo of ${name}`} style={StyleSheet.absoluteFill} />
      {overlay ? (
        <View
          style={[
            styles.overlay,
            { top: insets.top + theme.spacing.xs, paddingHorizontal: theme.spacing.xs },
          ]}
        >
          {overlay}
        </View>
      ) : null}
      <View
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
          <PriceTag price={price} size="lg" label="Starting price" onPhoto />
          {photoCount ? (
            <Text variant="label" color="onPhoto">
              {photoCount} photos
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
