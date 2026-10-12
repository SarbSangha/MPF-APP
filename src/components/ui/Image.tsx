import { Image as ExpoImage, type ImageProps as ExpoImageProps } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { IMAGE_CACHE_POLICY } from '@/api/images';
import { useTheme } from '@/theme';

import { Icon } from './Icon';

export interface ImageProps extends Omit<ExpoImageProps, 'source' | 'cachePolicy'> {
  /** Full URL from api/images, a bundled asset (require(...)), or null when the API sent no file */
  uri: string | number | null;
  /** Describe the photo, or pass "" for decorative images */
  alt: string;
}

/**
 * All remote images: memory + disk cache (works despite the API's no-store headers), tinted
 * placeholder while loading, and a neutral fallback when there's no image.
 * `recyclingKey` clears the previous photo when a list recycles the view, so a recycled card never
 * shows (or cross-fades from) another project's image.
 */
export function Image({ uri, alt, style, contentFit = 'cover', ...rest }: ImageProps) {
  const theme = useTheme();
  const decorative = alt === '';

  return (
    <View
      style={[styles.box, { backgroundColor: theme.colors.surfaceAlt }, style]}
      accessible={!decorative}
      accessibilityRole={decorative ? undefined : 'image'}
      accessibilityLabel={decorative ? undefined : alt}
      importantForAccessibility={decorative ? 'no-hide-descendants' : 'yes'}
    >
      {uri !== null && uri !== '' ? (
        <ExpoImage
          source={uri}
          style={StyleSheet.absoluteFill}
          contentFit={contentFit}
          cachePolicy={IMAGE_CACHE_POLICY}
          recyclingKey={typeof uri === 'string' ? uri : null}
          transition={theme.motion.duration.base}
          accessibilityIgnoresInvertColors
          {...rest}
        />
      ) : (
        <View style={styles.fallback}>
          <Icon name="image-outline" size={32} color="textSubtle" />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: 'hidden' },
  fallback: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
