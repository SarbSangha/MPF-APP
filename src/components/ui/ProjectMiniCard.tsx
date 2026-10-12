import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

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
  onPress: () => void;
  /** Icon button on the right (remove from saved) */
  action?: { icon: IconName; accessibilityLabel: string; onPress: () => void };
  /** row: full-width list row (Saved). tile: fixed-width carousel tile (Recently viewed). */
  layout?: 'row' | 'tile';
  testID?: string;
}

export const MINI_TILE_WIDTH = 168;

/**
 * Compact project card for projects kept on the device (saved, recently viewed), which only have
 * a name, photo, locality and price. Full listings use ProjectCard.
 */
export function ProjectMiniCard({
  name,
  image,
  locality,
  price,
  onPress,
  action,
  layout = 'row',
  testID,
}: ProjectMiniCardProps) {
  const theme = useTheme();
  const tile = layout === 'tile';
  const card = {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: theme.layout.hairline,
    borderRadius: theme.radius.lg,
  };
  return (
    <View style={[card, tile ? { width: MINI_TILE_WIDTH } : styles.row]}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={[name, locality].filter(Boolean).join(', ')}
        onPress={onPress}
        testID={testID}
        style={({ pressed }) => [
          tile ? null : styles.rowBody,
          { opacity: pressed ? 0.85 : 1, padding: theme.spacing.sm, gap: theme.spacing.md },
        ]}
      >
        <Image
          uri={image}
          alt=""
          style={
            tile
              ? { height: 104, borderRadius: theme.radius.md }
              : { width: 88, height: 88, borderRadius: theme.radius.md }
          }
        />
        <View style={[tile ? null : styles.flex, { gap: theme.spacing.xxs }]}>
          <Text variant="bodyStrong" numberOfLines={tile ? 1 : 2}>
            {name}
          </Text>
          {locality ? (
            <Text variant="caption" color="textMuted" numberOfLines={1}>
              {locality}
            </Text>
          ) : null}
          <PriceTag price={price} />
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
            styles.action,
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
  row: { flexDirection: 'row', alignItems: 'center' },
  rowBody: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  action: { alignItems: 'center', justifyContent: 'center' },
});
