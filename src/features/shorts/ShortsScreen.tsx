import { FlashList } from '@shopify/flash-list';
import { useEvent } from 'expo';
import { useFocusEffect } from 'expo-router';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StatusBar,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Icon, Image, Text } from '@/components/ui';
import { SHORTS, type Short } from '@/config/social';
import { analytics } from '@/lib/analytics';
import { openExternal } from '@/lib/links';
import { useTheme } from '@/theme';

/**
 * MPF Shorts tab (99acres' "99shorts"): one short per screen, swipe up for the next. Only the short on
 * screen has a player, so a short costs video data only when it's watched; the rest show their
 * poster. MPF videos play here (tap to pause, sound on/off); Vastu reels live on Instagram, so
 * their page offers "Watch on Instagram".
 */
export function ShortsScreen({ startId }: { startId?: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const startIndex = Math.max(
    0,
    SHORTS.findIndex((short) => short.id === startId),
  );
  const [height, setHeight] = useState(0);
  const [active, setActive] = useState(startIndex);
  const [muted, setMuted] = useState(false);
  // Tabs stay mounted: when another tab is open, no short has a player (stops and frees it)
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  const onLayout = (event: LayoutChangeEvent) => setHeight(event.nativeEvent.layout.height);

  const onScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!height) return;
      const index = Math.round(event.nativeEvent.contentOffset.y / height);
      setActive(Math.min(Math.max(index, 0), SHORTS.length - 1));
    },
    [height],
  );

  return (
    <View
      style={[styles.flex, { backgroundColor: theme.colors.galleryBackground }]}
      onLayout={onLayout}
      testID="shorts-screen"
    >
      <StatusBar barStyle="light-content" />
      {height ? (
        <FlashList
          data={SHORTS}
          keyExtractor={(short) => short.id}
          renderItem={({ item, index }) => (
            <ShortPage
              short={item}
              height={height}
              active={focused && index === active}
              muted={muted}
              onToggleMute={() => setMuted((value) => !value)}
            />
          )}
          extraData={{ active, muted, focused }}
          pagingEnabled
          showsVerticalScrollIndicator={false}
          initialScrollIndex={startIndex}
          onMomentumScrollEnd={onScrollEnd}
          decelerationRate="fast"
          maintainVisibleContentPosition={{ disabled: true }}
        />
      ) : null}

      {/* Over the feed: close and position */}
      <View
        style={[
          styles.topBar,
          {
            top: insets.top + theme.spacing.sm,
            left: theme.layout.screenPadding,
            right: theme.layout.screenPadding,
            gap: theme.spacing.sm,
          },
        ]}
        pointerEvents="box-none"
      >
        {/* On a pill: readable over bright videos */}
        <View
          style={[
            styles.titlePill,
            {
              gap: theme.spacing.sm,
              paddingHorizontal: theme.spacing.md,
              paddingVertical: theme.spacing.xs,
              borderRadius: theme.radius.pill,
              backgroundColor: theme.colors.photoScrim,
            },
          ]}
        >
          <Text variant="title3" style={{ color: theme.colors.onPhoto }}>
            {t('shorts.title')}
          </Text>
          <Text
            variant="label"
            style={{ color: theme.colors.onPhoto }}
            accessibilityLabel={t('shorts.position', { index: active + 1, count: SHORTS.length })}
          >
            {active + 1} / {SHORTS.length}
          </Text>
        </View>
      </View>
    </View>
  );
}

function ShortPage({
  short,
  height,
  active,
  muted,
  onToggleMute,
}: {
  short: Short;
  height: number;
  active: boolean;
  muted: boolean;
  onToggleMute: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <View style={{ height }} testID={`short-${short.id}`}>
      {short.kind === 'video' && active ? (
        <ActiveVideo short={short} muted={muted} onToggleMute={onToggleMute} />
      ) : (
        <Image
          uri={short.poster}
          alt=""
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.galleryBackground }]}
          // Vastu thumbnails are landscape with their title in the picture: show all of it
          contentFit={short.kind === 'instagram' ? 'contain' : 'cover'}
        />
      )}

      {/* Caption over a scrim, above the home indicator */}
      <View
        pointerEvents="box-none"
        style={[
          styles.caption,
          {
            paddingHorizontal: theme.layout.screenPadding,
            paddingTop: theme.spacing.lg,
            // The tab bar sits below and handles the home indicator
            paddingBottom: theme.spacing.lg,
            gap: theme.spacing.md,
            backgroundColor: theme.colors.photoScrim,
          },
        ]}
      >
        <Text variant="body" numberOfLines={4} style={{ color: theme.colors.onPhoto }}>
          {short.caption}
        </Text>
        {short.kind === 'instagram' ? (
          <Button
            label={t('shorts.watchOnInstagram')}
            icon="logo-instagram"
            variant="secondary"
            onPress={() => {
              analytics.track({
                name: 'video_start',
                params: { videoId: `instagram:${short.id}`, source: 'shorts' },
              });
              void openExternal(short.url);
            }}
            testID={`short-instagram-${short.id}`}
          />
        ) : null}
      </View>
    </View>
  );
}

function ActiveVideo({
  short,
  muted,
  onToggleMute,
}: {
  short: Extract<Short, { kind: 'video' }>;
  muted: boolean;
  onToggleMute: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const player = useVideoPlayer(short.uri, (created) => {
    created.loop = true;
    created.muted = muted;
    created.play();
    analytics.track({ name: 'video_start', params: { videoId: short.id, source: 'shorts' } });
  });
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  useEffect(() => setMuted(player, muted), [player, muted]);

  const togglePlay = () => (player.playing ? player.pause() : player.play());

  return (
    <View style={StyleSheet.absoluteFill}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls={false}
        fullscreenOptions={{ enable: false }}
        allowsPictureInPicture={false}
        testID="short-player"
      />
      {status !== 'readyToPlay' ? (
        <Image uri={short.poster} alt="" style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={isPlaying ? t('shorts.pause') : t('shorts.play')}
        onPress={togglePlay}
        style={[StyleSheet.absoluteFill, styles.center]}
        testID="short-toggle-play"
      >
        {status === 'error' ? (
          <View style={[styles.center, { gap: theme.spacing.md, padding: theme.spacing.xl }]}>
            <Icon name="cloud-offline-outline" size={32} color="onPhoto" />
            <Text variant="bodyStrong" align="center" style={{ color: theme.colors.onPhoto }}>
              {t('video.error')}
            </Text>
            <Button
              label={t('common.retry')}
              variant="secondary"
              onPress={() => void player.replaceAsync(short.uri).then(() => player.play())}
            />
          </View>
        ) : status !== 'readyToPlay' ? (
          <ActivityIndicator
            size="large"
            color={theme.colors.onPhoto}
            accessibilityLabel={t('video.loading')}
          />
        ) : !isPlaying ? (
          <View
            style={[
              styles.center,
              {
                width: theme.layout.minTouch + theme.spacing.xl,
                height: theme.layout.minTouch + theme.spacing.xl,
                borderRadius: theme.radius.pill,
                backgroundColor: theme.colors.photoScrim,
              },
            ]}
          >
            <Icon name="play" size={32} color="onPhoto" />
          </View>
        ) : null}
      </Pressable>

      <View
        style={[
          styles.side,
          {
            right: theme.layout.screenPadding,
            top: insets.top + theme.spacing.sm,
          },
        ]}
      >
        <RoundButton
          icon={muted ? 'volume-mute' : 'volume-high'}
          label={muted ? t('shorts.unmute') : t('shorts.mute')}
          onPress={onToggleMute}
          testID="short-mute"
        />
      </View>
    </View>
  );
}

/** The sound setting is shared by every short, so it's applied to each new player */
function setMuted(player: VideoPlayer, muted: boolean) {
  player.muted = muted;
}

function RoundButton({
  icon,
  label,
  onPress,
  testID,
}: {
  icon: 'volume-mute' | 'volume-high';
  label: string;
  onPress: () => void;
  testID?: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.center,
        {
          width: theme.layout.minTouch,
          height: theme.layout.minTouch,
          borderRadius: theme.radius.pill,
          backgroundColor: theme.colors.photoScrim,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <Icon name={icon} size={24} color="onPhoto" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  topBar: { position: 'absolute', flexDirection: 'row', alignItems: 'center' },
  titlePill: { flexDirection: 'row', alignItems: 'center' },
  side: { position: 'absolute' },
  caption: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
