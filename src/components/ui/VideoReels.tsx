import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Image } from './Image';
import { Text } from './Text';

/** Portrait (9:16) cards, like the reels they show */
export const REEL_CARD_WIDTH = 160;
const REEL_CARD_HEIGHT = Math.round((REEL_CARD_WIDTH * 16) / 9);

export interface ReelItem {
  id: string;
  caption: string;
  /** Bundled poster (require(...)) or URL */
  poster: number | string;
}

export interface VideoReelsProps {
  videos: readonly ReelItem[];
  onOpen: (index: number) => void;
  /**
   * "inset": the parent has no side padding (Home), so the strip pads itself.
   * "bleed": the parent is padded (Screen, lists), so the strip reaches the screen edges.
   */
  edge?: 'inset' | 'bleed';
  /** Optional last tile, e.g. "Follow on Instagram" */
  more?: { label: string; hint: string; icon: IconName; onPress: () => void };
  /** Screen-reader name for the strip */
  label: string;
  testID?: string;
}

/**
 * A horizontal strip of video cards: poster, play button and caption. Nothing plays here and no
 * video data is used; tapping a card calls onOpen (show it in VideoViewer).
 */
export function VideoReels({
  videos,
  onOpen,
  edge = 'inset',
  more,
  label,
  testID,
}: VideoReelsProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const pad = theme.layout.screenPadding;
  const card = {
    width: REEL_CARD_WIDTH,
    height: REEL_CARD_HEIGHT,
    borderRadius: theme.radius.lg,
  };
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel={label}
      style={edge === 'bleed' ? { marginHorizontal: -pad } : undefined}
      contentContainerStyle={{ paddingHorizontal: pad, gap: theme.spacing.md }}
      testID={testID}
    >
      {videos.map((video, index) => (
        <Pressable
          key={video.id}
          accessibilityRole="button"
          accessibilityLabel={video.caption}
          accessibilityHint={t('video.play')}
          onPress={() => onOpen(index)}
          testID={`reel-${video.id}`}
          style={({ pressed }) => [styles.card, card, { opacity: pressed ? 0.85 : 1 }]}
        >
          <Image uri={video.poster} alt="" style={StyleSheet.absoluteFill} />
          <View style={[styles.fill, styles.center]}>
            <View
              style={[
                styles.center,
                {
                  width: theme.layout.minTouch,
                  height: theme.layout.minTouch,
                  borderRadius: theme.radius.pill,
                  backgroundColor: theme.colors.photoScrim,
                },
              ]}
            >
              <Icon name="play" size={24} tint={theme.colors.onPhoto} />
            </View>
          </View>
          <View
            style={[
              styles.caption,
              { backgroundColor: theme.colors.photoScrim, padding: theme.spacing.sm },
            ]}
          >
            <Text variant="caption" numberOfLines={3} style={{ color: theme.colors.onPhoto }}>
              {video.caption}
            </Text>
          </View>
        </Pressable>
      ))}
      {more ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={more.label}
          accessibilityHint={more.hint}
          onPress={more.onPress}
          testID="reels-more"
          style={({ pressed }) => [
            styles.card,
            styles.center,
            card,
            {
              gap: theme.spacing.sm,
              padding: theme.spacing.md,
              borderWidth: theme.layout.hairline,
              borderColor: theme.colors.border,
              backgroundColor: pressed ? theme.colors.surfacePressed : theme.colors.surface,
            },
          ]}
        >
          <View
            style={[
              styles.center,
              {
                width: theme.layout.minTouch,
                height: theme.layout.minTouch,
                borderRadius: theme.radius.pill,
                backgroundColor: theme.colors.primarySoft,
              },
            ]}
          >
            <Icon name={more.icon} size={24} color="onPrimarySoft" />
          </View>
          <Text variant="label" align="center">
            {more.label}
          </Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden' },
  fill: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  caption: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
