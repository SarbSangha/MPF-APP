import { useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  acceptPhotos,
  makeCover,
  MAX_PHOTOS,
  movePhoto,
  type ListingForm,
  type ListingPhoto,
} from '@/api/domain/post-property';
import { Badge, Button, ButtonRow, Card, Icon, Image, Text, type IconName } from '@/components/ui';
import { openAppSettings, pickPhotos, type PhotoSource } from '@/lib/photos';
import { useTheme } from '@/theme';

import { TextField } from './fields';

function PhotoAction({
  icon,
  label,
  onPress,
  disabled = false,
  testID,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  testID: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.action,
        {
          width: theme.layout.minTouch,
          height: theme.layout.minTouch,
          opacity: disabled ? 0.35 : pressed ? 0.6 : 1,
        },
      ]}
    >
      <Icon name={icon} size={24} color="textMuted" />
    </Pressable>
  );
}

/**
 * Step 4: photos from the camera or the gallery. Permission is asked only when "Take photo" is
 * tapped; a refusal explains why and, when the system will not ask again, offers Settings.
 * The first photo is the cover; photos are reordered with move buttons.
 */
export function PhotosStep() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { control, setValue, formState, clearErrors } = useFormContext<ListingForm>();
  const photos = useWatch({ control, name: 'photos' });
  const [busy, setBusy] = useState<PhotoSource | null>(null);
  const [denied, setDenied] = useState<{ canAskAgain: boolean } | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  const remaining = MAX_PHOTOS - photos.length;
  // Photos already in the account stay as they are: the backend only adds new ones
  const hasSaved = photos.some((photo) => photo.remote);

  const update = (next: ListingPhoto[]) => {
    setValue('photos', next, { shouldDirty: true });
    if (next.length) clearErrors('photos');
  };

  const add = async (source: PhotoSource) => {
    setBusy(source);
    setNotes([]);
    try {
      const result = await pickPhotos(source, remaining);
      if (result.status === 'denied') {
        setDenied({ canAskAgain: result.canAskAgain });
        return;
      }
      setDenied(null);
      if (result.status === 'cancelled') return;
      const { accepted, rejected } = acceptPhotos(photos, result.photos);
      update([...photos, ...accepted]);
      setNotes([
        ...new Set(rejected.map((item) => item.reason)),
        ...(result.failed ? [t('postProperty.photos.failed', { count: result.failed })] : []),
      ]);
    } catch {
      setNotes([t('postProperty.photos.pickError')]);
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={{ gap: theme.spacing.lg }} testID="listing-step-4">
      <Text variant="body" color="textMuted">
        {t('postProperty.photos.intro', { max: MAX_PHOTOS })}
      </Text>

      <ButtonRow
        items={[
          {
            key: 'camera',
            variant: 'secondary',
            icon: 'camera-outline',
            label: t('postProperty.photos.camera'),
            shortLabel: t('postProperty.photos.cameraShort'),
            loading: busy === 'camera',
            disabled: remaining <= 0 || busy !== null,
            onPress: () => void add('camera'),
            testID: 'listing-photo-camera',
          },
          {
            key: 'gallery',
            variant: 'secondary',
            icon: 'images-outline',
            label: t('postProperty.photos.gallery'),
            loading: busy === 'library',
            disabled: remaining <= 0 || busy !== null,
            onPress: () => void add('library'),
            testID: 'listing-photo-gallery',
          },
        ]}
      />

      {denied ? (
        <Card style={{ gap: theme.spacing.sm }} testID="listing-photo-denied">
          <Text variant="title3" accessibilityRole="header">
            {t('postProperty.photos.deniedTitle')}
          </Text>
          <Text variant="body" color="textMuted">
            {denied.canAskAgain
              ? t('postProperty.photos.deniedMessage')
              : t('postProperty.photos.blockedMessage')}
          </Text>
          <View style={styles.start}>
            {denied.canAskAgain ? (
              <Button
                variant="ghost"
                label={t('postProperty.photos.tryAgain')}
                onPress={() => void add('camera')}
                testID="listing-photo-retry"
              />
            ) : (
              <Button
                variant="ghost"
                icon="settings-outline"
                label={t('postProperty.photos.openSettings')}
                onPress={() => void openAppSettings()}
                testID="listing-photo-settings"
              />
            )}
          </View>
        </Card>
      ) : null}

      {notes.map((note) => (
        <Text key={note} variant="label" color="danger" accessibilityLiveRegion="polite">
          {note}
        </Text>
      ))}
      {hasSaved ? (
        <Text variant="caption" color="textMuted" testID="photos-saved-note">
          {t('postProperty.photos.savedNote')}
        </Text>
      ) : null}
      {formState.errors.photos?.message ? (
        <Text variant="label" color="danger" accessibilityLiveRegion="polite" testID="photos-error">
          {formState.errors.photos.message}
        </Text>
      ) : null}

      <Text variant="label" color="textMuted" accessibilityLiveRegion="polite">
        {t('postProperty.photos.count', { count: photos.length, max: MAX_PHOTOS })}
      </Text>

      <View style={{ gap: theme.spacing.md }}>
        {photos.map((photo, index) => {
          const position = t('postProperty.photos.position', {
            index: index + 1,
            total: photos.length,
          });
          return (
            <Card
              key={photo.uri}
              style={[styles.row, { padding: theme.spacing.sm, gap: theme.spacing.sm }]}
              testID={`listing-photo-${index}`}
            >
              <View>
                <Image
                  uri={photo.uri}
                  alt={position}
                  style={{ width: 96, height: 72, borderRadius: theme.radius.sm }}
                />
                {index === 0 ? (
                  <View style={[styles.cover, { top: theme.spacing.xs, left: theme.spacing.xs }]}>
                    <Badge label={t('postProperty.photos.cover')} kind="rera" />
                  </View>
                ) : null}
              </View>
              <View style={[styles.flex, styles.actions]}>
                <PhotoAction
                  icon="star-outline"
                  label={t('postProperty.photos.makeCover', { position })}
                  disabled={index === 0 || hasSaved}
                  onPress={() => update(makeCover(photos, index))}
                  testID={`listing-photo-${index}-cover`}
                />
                <PhotoAction
                  icon="arrow-up"
                  label={t('postProperty.photos.moveEarlier', { position })}
                  disabled={index === 0 || hasSaved}
                  onPress={() => update(movePhoto(photos, index, -1))}
                  testID={`listing-photo-${index}-up`}
                />
                <PhotoAction
                  icon="arrow-down"
                  label={t('postProperty.photos.moveLater', { position })}
                  disabled={index === photos.length - 1 || hasSaved}
                  onPress={() => update(movePhoto(photos, index, 1))}
                  testID={`listing-photo-${index}-down`}
                />
                <PhotoAction
                  icon="trash-outline"
                  label={t('postProperty.photos.remove', { position })}
                  disabled={photo.remote}
                  onPress={() => update(photos.filter((_, i) => i !== index))}
                  testID={`listing-photo-${index}-remove`}
                />
              </View>
            </Card>
          );
        })}
      </View>
      <TextField
        name="virtualTour"
        label={t('postProperty.fields.virtualTour')}
        placeholder="https://"
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  start: { alignItems: 'flex-start' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end' },
  action: { alignItems: 'center', justifyContent: 'center' },
  cover: { position: 'absolute' },
});
