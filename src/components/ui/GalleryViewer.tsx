import { Image as ExpoImage } from 'expo-image';
import { useCallback, useRef, useState } from 'react';
import { Modal, Pressable, StatusBar, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fitContainer, Gallery, type GalleryRefType } from 'react-native-zoom-toolkit';

import { IMAGE_CACHE_POLICY } from '@/api/images';
import { useTheme } from '@/theme';

import { Icon } from './Icon';
import { Text } from './Text';

export interface GalleryViewerProps {
  /** Image URLs */
  images: readonly string[];
  /** Open at this index; null = closed */
  index: number | null;
  onClose: () => void;
  /** Called with the photo on screen (analytics, keeping a grid in sync) */
  onIndexChange?: (index: number) => void;
  /** For screen readers: "{name}, photo 3 of 12" */
  title: string;
  closeLabel?: string;
}

/**
 * Full-screen photo viewer: swipe between photos, pinch and double-tap to zoom, counter, close
 * button; Android Back closes it (Modal onRequestClose). Built on react-native-zoom-toolkit's
 * Gallery (pure JS on Reanimated + Gesture Handler, see docs/decisions).
 */
export function GalleryViewer({
  images,
  index,
  onClose,
  onIndexChange,
  title,
  closeLabel = 'Close gallery',
}: GalleryViewerProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const gallery = useRef<GalleryRefType>(null);
  const [current, setCurrent] = useState(index ?? 0);
  const open = index !== null && images.length > 0;

  // Opening at a new photo resets the counter (state adjusted during render, not in an effect)
  const [openedAt, setOpenedAt] = useState(index);
  if (openedAt !== index) {
    setOpenedAt(index);
    if (index !== null) setCurrent(index);
  }

  const changeIndex = useCallback(
    (next: number) => {
      setCurrent(next);
      onIndexChange?.(next);
    },
    [onIndexChange],
  );

  return (
    <Modal
      visible={open}
      animationType="fade"
      transparent={false}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
      supportedOrientations={['portrait', 'landscape']}
    >
      <StatusBar barStyle="light-content" />
      <GestureHandlerRootView
        style={[styles.root, { backgroundColor: theme.colors.galleryBackground }]}
      >
        {open ? (
          <Gallery
            ref={gallery}
            data={images as string[]}
            initialIndex={Math.min(index ?? 0, images.length - 1)}
            keyExtractor={(uri, i) => `${i}-${uri}`}
            renderItem={(uri, i) => (
              <GalleryPhoto uri={uri} label={`${title}, photo ${i + 1} of ${images.length}`} />
            )}
            onIndexChange={changeIndex}
            maxScale={6}
            windowSize={3}
          />
        ) : null}

        <View
          pointerEvents="box-none"
          style={[
            styles.topBar,
            {
              paddingTop: insets.top + theme.spacing.xs,
              paddingHorizontal: theme.spacing.sm,
            },
          ]}
        >
          <Text
            variant="bodyStrong"
            style={{ color: theme.colors.onPhoto, paddingLeft: theme.spacing.sm }}
            accessibilityLiveRegion="polite"
            testID="gallery-counter"
          >
            {current + 1} / {images.length}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={closeLabel}
            onPress={onClose}
            hitSlop={8}
            testID="gallery-close"
            style={({ pressed }) => [
              styles.close,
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
      </GestureHandlerRootView>
    </Modal>
  );
}

/** One photo, fitted to the screen once its size is known (needed for correct pan limits). */
function GalleryPhoto({ uri, label }: { uri: string; label: string }) {
  const window = useWindowDimensions();
  const [aspect, setAspect] = useState(4 / 3);
  const size = fitContainer(aspect, { width: window.width, height: window.height });
  return (
    <ExpoImage
      source={uri}
      style={size}
      contentFit="contain"
      cachePolicy={IMAGE_CACHE_POLICY}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      onLoad={(event) => {
        const { width, height } = event.source;
        if (width > 0 && height > 0) setAspect(width / height);
      }}
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  close: { alignItems: 'center', justifyContent: 'center' },
});
