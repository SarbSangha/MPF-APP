import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

import { Badge } from './Badge';
import { Card } from './Card';
import { Icon } from './Icon';
import { Image } from './Image';
import { Text } from './Text';

export interface OwnerListingCardProps {
  title: string;
  /** Full image URL, or null */
  image: string | null;
  /** Formatted already ("₹ 89 L"), or null for "Price on Request" */
  price: string | null;
  priceOnRequest: string;
  place: string | null;
  /** Short facts in order: "2 BHK", "2 baths", "1,035 sq ft" */
  facts: string[];
  /** Who posted it: "Owner" / "Broker" */
  tag: string | null;
  onPress: () => void;
  testID?: string;
}

export const OWNER_LISTING_IMAGE_RATIO = 4 / 3;

/**
 * A property posted by its owner or a broker (the website's /properties card): photo with who
 * posted it, price, title, place, and the facts line. One touch target.
 */
export function OwnerListingCard({
  title,
  image,
  price,
  priceOnRequest,
  place,
  facts,
  tag,
  onPress,
  testID,
}: OwnerListingCardProps) {
  const theme = useTheme();
  return (
    <Card
      padded={false}
      onPress={onPress}
      accessibilityLabel={[title, price ?? priceOnRequest, place, ...facts, tag]
        .filter(Boolean)
        .join('. ')}
      accessibilityHint="Opens the property"
      testID={testID}
      style={styles.flex}
    >
      <View>
        <Image uri={image} alt="" style={{ aspectRatio: OWNER_LISTING_IMAGE_RATIO }} />
        {tag ? (
          <View style={[styles.absolute, { top: theme.spacing.md, left: theme.spacing.md }]}>
            <Badge label={tag} kind="readyToMove" />
          </View>
        ) : null}
      </View>
      <View style={[styles.flex, { padding: theme.spacing.lg, gap: theme.spacing.xs }]}>
        <Text variant="price">{price ?? priceOnRequest}</Text>
        <Text variant="title3" numberOfLines={2}>
          {title}
        </Text>
        {place ? (
          <View style={[styles.row, { gap: theme.spacing.xxs }]}>
            <Icon name="location-outline" size={16} color="textMuted" />
            <Text variant="caption" color="textMuted" numberOfLines={1} style={styles.shrink}>
              {place}
            </Text>
          </View>
        ) : null}
        {facts.length ? (
          <Text variant="label" color="textMuted" numberOfLines={1} style={styles.bottom}>
            {facts.join(' · ')}
          </Text>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  absolute: { position: 'absolute' },
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  bottom: { marginTop: 'auto' },
});
