import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Linking } from 'react-native';

import { PHOTO_JPEG_QUALITY, photoTargetSize, type ListingPhoto } from '@/api/domain/post-property';

import { logger } from './logger';

export type PhotoSource = 'camera' | 'library';

export type PickPhotosResult =
  | { status: 'picked'; photos: ListingPhoto[]; failed: number }
  | { status: 'cancelled' }
  /** canAskAgain false = "never ask again": only the system Settings can turn it on */
  | { status: 'denied'; canAskAgain: boolean };

/**
 * Resizes a picked image so its longest side is at most PHOTO_MAX_SIDE and saves it as a JPEG.
 * That bounds the upload size: a 1920 px JPEG at this quality is far below the 5 MB limit.
 */
export async function preparePhoto(asset: {
  uri: string;
  width: number;
  height: number;
}): Promise<ListingPhoto> {
  const context = ImageManipulator.manipulate(asset.uri);
  if (asset.width > 0 && asset.height > 0) {
    const target = photoTargetSize(asset.width, asset.height);
    if (target.width !== asset.width) context.resize(target);
  }
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: PHOTO_JPEG_QUALITY });
  return { uri: saved.uri, width: saved.width, height: saved.height, size: null };
}

/**
 * Camera or gallery, asked for only when the user taps "add photo". The gallery uses the system
 * photo picker, which needs no permission; the camera asks for the camera permission the first
 * time. `limit` = how many more photos fit.
 */
export async function pickPhotos(source: PhotoSource, limit: number): Promise<PickPhotosResult> {
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return { status: 'denied', canAskAgain: permission.canAskAgain };
  }
  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync({ mediaTypes: 'images', quality: 1 })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: 'images',
          allowsMultipleSelection: true,
          selectionLimit: Math.max(1, limit),
          quality: 1,
        });
  if (result.canceled) return { status: 'cancelled' };

  const photos: ListingPhoto[] = [];
  let failed = 0;
  for (const asset of result.assets) {
    try {
      photos.push(await preparePhoto(asset));
    } catch (error) {
      failed += 1;
      logger.warn('[photos] could not prepare a photo', error);
    }
  }
  return { status: 'picked', photos, failed };
}

/** The app's page in the system Settings, to turn a refused permission back on. */
export const openAppSettings = () => Linking.openSettings();
