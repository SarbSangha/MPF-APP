import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

import { Button } from './Button';
import { Icon } from './Icon';
import { Text } from './Text';

export interface ViewerVideo {
  uri: string;
  caption: string;
}

export interface VideoViewerProps {
  /** The video to play; null = closed */
  video: ViewerVideo | null;
  onClose: () => void;
}

/**
 * Full-screen video player: plays with sound and the system controls, caption below, close
 * button; Android Back closes it. The player exists only while the viewer is open, so nothing is
 * downloaded before a video is chosen, and closing stops it.
 */
export function VideoViewer({ video, onClose }: VideoViewerProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  return (
    <Modal
      visible={video !== null}
      animationType="fade"
      transparent={false}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
      supportedOrientations={['portrait', 'landscape']}
    >
      <StatusBar barStyle="light-content" />
      <View
        style={[
          styles.root,
          {
            backgroundColor: theme.colors.galleryBackground,
            paddingTop: insets.top,
            paddingBottom: insets.bottom,
          },
        ]}
        testID="video-viewer"
      >
        <View style={[styles.topBar, { paddingHorizontal: theme.spacing.sm }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('video.close')}
            onPress={onClose}
            hitSlop={8}
            testID="video-close"
            style={({ pressed }) => [
              styles.center,
              {
                width: theme.layout.minTouch,
                height: theme.layout.minTouch,
                borderRadius: theme.radius.pill,
                backgroundColor: pressed ? theme.colors.photoScrim : 'transparent',
              },
            ]}
          >
            <Icon name="close" size={32} tint={theme.colors.onPhoto} />
          </Pressable>
        </View>
        {video ? <Playback key={video.uri} video={video} /> : null}
      </View>
    </Modal>
  );
}

function Playback({ video }: { video: ViewerVideo }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const player = useVideoPlayer(video.uri, (created) => {
    created.loop = true;
    created.play();
  });
  const { status } = useEvent(player, 'statusChange', { status: player.status });

  const retry = () => {
    void player.replaceAsync(video.uri).then(() => player.play());
  };

  return (
    <>
      <View style={styles.flex}>
        <VideoView
          player={player}
          style={styles.flex}
          contentFit="contain"
          nativeControls
          fullscreenOptions={{ enable: false }}
          allowsPictureInPicture={false}
          accessibilityLabel={video.caption}
          testID="video-player"
        />
        {status === 'error' ? (
          <View
            style={[styles.overlay, styles.center, { padding: theme.spacing.xl }]}
            accessibilityLiveRegion="polite"
          >
            <View style={[styles.center, { gap: theme.spacing.md }]}>
              <Icon name="cloud-offline-outline" size={32} tint={theme.colors.onPhoto} />
              <Text variant="bodyStrong" align="center" style={{ color: theme.colors.onPhoto }}>
                {t('video.error')}
              </Text>
              <Button
                label={t('common.retry')}
                variant="secondary"
                onPress={retry}
                testID="video-retry"
              />
            </View>
          </View>
        ) : status !== 'readyToPlay' ? (
          <View style={[styles.overlay, styles.center]} pointerEvents="none">
            <ActivityIndicator
              size="large"
              color={theme.colors.onPhoto}
              accessibilityLabel={t('video.loading')}
              testID="video-loading"
            />
          </View>
        ) : null}
      </View>
      <ScrollView
        style={styles.caption}
        contentContainerStyle={{
          paddingHorizontal: theme.layout.screenPadding,
          paddingVertical: theme.spacing.md,
        }}
      >
        <Text variant="body" style={{ color: theme.colors.onPhoto }}>
          {video.caption}
        </Text>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  topBar: { flexDirection: 'row', justifyContent: 'flex-end' },
  center: { alignItems: 'center', justifyContent: 'center' },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  caption: { flexGrow: 0, maxHeight: '30%' },
});
