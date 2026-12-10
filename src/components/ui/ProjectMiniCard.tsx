import { Pressable, StyleSheet, View } from 'react-native';

import { formatPriceForA11y, parsePrice } from '@/api/domain/price';
import { allStatuses, type ProjectStatusKey } from '@/api/domain/status';
import { useTheme } from '@/theme';

import { Badge, badgeKindForStatus } from './Badge';
import { Icon, type IconName } from './Icon';
import { Image } from './Image';
import { PriceTag } from './PriceTag';
import { Text } from './Text';

export interface ProjectMiniCardProps {
  name: string;
  /** Full image URL, or null */
  image: string | null;
  locality?: string | null;
  /** Crores string from the API, or null for "Price on Request" */
  price: string | null;
  /** Builder name, for "By …" (projects stored before Dec 2026 have none) */
  builder?: string | null;
  /** Status badge on the photo (projects stored before Dec 2026 have none) */
  status?: ProjectStatusKey | null;
  onPress: () => void;
  /** Icon button on the right (remove from saved) */
  action?: { icon: IconName; accessibilityLabel: string; onPress: () => void };
  /** row: full-width list row (Saved). tile: fixed-width carousel tile (Recently viewed). */
  layout?: 'row' | 'tile';
  testID?: string;
}

export const MINI_TILE_WIDTH = 224;
const TILE_IMAGE_HEIGHT = 120;
const ROW_IMAGE_SIZE = 88;

/**
 * Compact project card for projects kept on the device (saved, recently viewed), which only have
 * a name, photo, locality, price, builder and status. Full listings use ProjectCard.
 * The tile is a small version of ProjectCard (the website's card): photo with status badge and
 * locality pill; name, "By builder", price with "Onwards"; "View details" with an arrow.
 */
export function ProjectMiniCard({
  name,
  image,
  locality,
  price,
  builder,
  status,
  onPress,
  action,
  layout = 'row',
  testID,
}: ProjectMiniCardProps) {
  const theme = useTheme();
  const tile = layout === 'tile';
  const statusInfo = status ? allStatuses().find((item) => item.key === status) : undefined;
  const isAmount = parsePrice(price).kind === 'amount';
  const spoken = [
    name,
    locality,
    isAmount ? `${formatPriceForA11y(price)} onwards` : formatPriceForA11y(price),
    statusInfo?.label,
    builder ? `by ${builder}` : undefined,
  ]
    .filter(Boolean)
    .join('. ');
  const card = {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: theme.layout.hairline,
    borderRadius: theme.radius.lg,
  };

  const priceBlock = (
    <View style={[styles.row, { gap: theme.spacing.xs }]}>
      <PriceTag price={price} />
      {isAmount ? (
        <Text variant="caption" color="textMuted">
          Onwards
        </Text>
      ) : null}
    </View>
  );

  if (tile) {
    return (
      <View style={[card, styles.clip, { width: MINI_TILE_WIDTH }]}>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={spoken}
          onPress={onPress}
          testID={testID}
          style={({ pressed }) => [styles.flex, { opacity: pressed ? 0.85 : 1 }]}
        >
          <View>
            <Image uri={image} alt="" style={{ height: TILE_IMAGE_HEIGHT }} />
            {statusInfo ? (
              <View style={[styles.absolute, { top: theme.spacing.sm, left: theme.spacing.sm }]}>
                <Badge label={statusInfo.label} kind={badgeKindForStatus(statusInfo.key)} />
              </View>
            ) : null}
            {locality ? (
              <View
                style={[
                  styles.absolute,
                  styles.row,
                  styles.pill,
                  {
                    left: theme.spacing.sm,
                    bottom: theme.spacing.sm,
                    gap: theme.spacing.xxs,
                    paddingVertical: theme.spacing.xxs,
                    paddingHorizontal: theme.spacing.sm,
                    borderRadius: theme.radius.pill,
                    backgroundColor: theme.colors.photoScrim,
                  },
                ]}
              >
                <Icon name="location" size={16} color="onPhoto" />
                <Text variant="caption" color="onPhoto" numberOfLines={1} style={styles.shrink}>
                  {locality}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={[styles.flex, { padding: theme.spacing.md, gap: theme.spacing.xxs }]}>
            <Text variant="bodyStrong" numberOfLines={1}>
              {name}
            </Text>
            {builder ? (
              <Text variant="caption" color="textMuted" numberOfLines={1}>
                By {builder}
              </Text>
            ) : null}
            {priceBlock}
            <View
              style={[
                styles.row,
                styles.bottom,
                {
                  gap: theme.spacing.sm,
                  marginTop: theme.spacing.sm,
                  paddingTop: theme.spacing.sm,
                  borderTopWidth: theme.layout.hairline,
                  borderTopColor: theme.colors.border,
                },
              ]}
            >
              <Text variant="label" color="primary" style={styles.flex}>
                View details
              </Text>
              <View
                style={[
                  styles.center,
                  {
                    width: theme.spacing.xxl,
                    height: theme.spacing.xxl,
                    borderRadius: theme.radius.pill,
                    backgroundColor: theme.colors.primary,
                  },
                ]}
              >
                <Icon name="arrow-forward" size={16} color="onPrimary" />
              </View>
            </View>
          </View>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[card, styles.row]}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={spoken}
        onPress={onPress}
        testID={testID}
        style={({ pressed }) => [
          styles.rowBody,
          { opacity: pressed ? 0.85 : 1, padding: theme.spacing.sm, gap: theme.spacing.md },
        ]}
      >
        <View>
          <Image
            uri={image}
            alt=""
            style={{ width: ROW_IMAGE_SIZE, height: ROW_IMAGE_SIZE, borderRadius: theme.radius.md }}
          />
        </View>
        <View style={[styles.flex, { gap: theme.spacing.xxs }]}>
          <Text variant="bodyStrong" numberOfLines={2}>
            {name}
          </Text>
          {builder ? (
            <Text variant="caption" color="textMuted" numberOfLines={1}>
              By {builder}
            </Text>
          ) : null}
          {locality ? (
            <View style={[styles.row, { gap: theme.spacing.xxs }]}>
              <Icon name="location-outline" size={16} color="textMuted" />
              <Text variant="caption" color="textMuted" numberOfLines={1} style={styles.shrink}>
                {locality}
              </Text>
            </View>
          ) : null}
          {priceBlock}
        </View>
      </Pressable>
      {action ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={action.accessibilityLabel}
          onPress={action.onPress}
          hitSlop={4}
          testID={testID ? `${testID}-action` : undefined}
          style={[
            styles.center,
            { width: theme.layout.minTouch, minHeight: theme.layout.minTouch },
          ]}
        >
          <Icon name={action.icon} size={24} color="primary" />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  absolute: { position: 'absolute' },
  clip: { overflow: 'hidden' },
  // Hugs the place name; long names stop short of the tile's right edge
  pill: { maxWidth: '90%' },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowBody: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  bottom: { marginTop: 'auto' },
});
