import { router, type Href } from 'expo-router';
import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatRupees, listingTitle, STEP_COUNT } from '@/api/domain/post-property';
import type { ListingStatus, MyListing } from '@/api/listings';
import {
  Badge,
  Button,
  Card,
  ConfirmSheet,
  ErrorState,
  Header,
  Icon,
  Image,
  Screen,
  Skeleton,
  SkeletonGroup,
  Text,
  type BadgeKind,
  type ConfirmSheetHandle,
} from '@/components/ui';
import { useAuthStore } from '@/stores/auth-store';
import { useListingDraftStore } from '@/stores/listing-draft-store';
import { useTheme } from '@/theme';

import { useMyListings } from './useMyListings';

const STATUS_BADGE: Record<ListingStatus, BadgeKind> = {
  PENDING: 'underConstruction',
  APPROVED: 'readyToMove',
  REJECTED: 'neutral',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (at: number) => {
  const date = new Date(at);
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
};

function ListingRow({ listing, index }: { listing: MyListing; index: number }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const place = [listing.locality, listing.city].filter(Boolean).join(', ');
  const status = t(`postProperty.status.${listing.status}`);
  return (
    <Card
      accessible
      accessibilityLabel={[listing.title, place, status].filter(Boolean).join('. ')}
      style={[styles.row, { padding: theme.spacing.md, gap: theme.spacing.md }]}
      testID={`my-listing-${index}`}
    >
      <Image
        uri={listing.cover}
        alt=""
        style={{ width: 88, height: 66, borderRadius: theme.radius.sm }}
      />
      <View style={[styles.flex, { gap: theme.spacing.xs }]}>
        <Text variant="bodyStrong" numberOfLines={2}>
          {listing.title}
        </Text>
        {listing.totalPrice ? (
          <Text variant="label">{formatRupees(listing.totalPrice)}</Text>
        ) : null}
        <Text variant="caption" color="textMuted">
          {t('postProperty.submittedOn', { date: day(listing.submittedAt) })}
        </Text>
        <View style={styles.start}>
          <Badge label={status} kind={STATUS_BADGE[listing.status]} />
        </View>
      </View>
    </Card>
  );
}

/**
 * The Post tab. Signed out: what posting needs and Login. Signed in: start a listing (or resume
 * the draft saved on this phone) and "My listings" with each one's moderation status.
 */
export function PostPropertyScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const status = useAuthStore((state) => state.status);
  const user = useAuthStore((state) => state.user);
  const draft = useListingDraftStore((state) => state.draft);
  const discard = useListingDraftStore((state) => state.discard);
  const listings = useMyListings();
  const confirmDiscard = useRef<ConfirmSheetHandle>(null);
  const start = () => router.push('/post-listing' as Href);

  const header = <Header title={t('postProperty.title')} />;

  if (status === 'loading') {
    return (
      <Screen header={header}>
        <SkeletonGroup>
          <View style={{ gap: theme.spacing.md, paddingTop: theme.spacing.lg }}>
            <Skeleton height={160} radius="lg" />
            <Skeleton height={90} radius="lg" />
          </View>
        </SkeletonGroup>
      </Screen>
    );
  }

  if (!user) {
    return (
      <Screen scroll header={header}>
        <Card style={{ gap: theme.spacing.lg, marginTop: theme.spacing.lg }} testID="post-guest">
          <View style={{ gap: theme.spacing.xs }}>
            <Text variant="title2" accessibilityRole="header">
              {t('postProperty.guestTitle')}
            </Text>
            <Text variant="body" color="textMuted">
              {t('postProperty.guestMessage')}
            </Text>
          </View>
          {(['details', 'photos', 'review'] as const).map((key) => (
            <View key={key} style={[styles.row, { gap: theme.spacing.md }]}>
              <Icon name="checkmark-circle-outline" size={24} color="primary" />
              <Text variant="body" style={styles.flex}>
                {t(`postProperty.guestPoints.${key}`)}
              </Text>
            </View>
          ))}
          <Button
            label={t('postProperty.loginToPost')}
            size="lg"
            fullWidth
            onPress={() => router.push('/login?next=/post-listing' as Href)}
            testID="post-login"
          />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen scroll header={header}>
      <View style={{ gap: theme.spacing.lg, paddingTop: theme.spacing.lg }} testID="post-home">
        {draft ? (
          <Card style={{ gap: theme.spacing.md }} testID="post-draft">
            <View style={{ gap: theme.spacing.xs }}>
              <Text variant="title3" accessibilityRole="header">
                {t('postProperty.draftTitle')}
              </Text>
              <Text variant="body" numberOfLines={2}>
                {listingTitle(draft.form)}
              </Text>
              <Text variant="label" color="textMuted">
                {t('postProperty.draftProgress', {
                  step: draft.step,
                  total: STEP_COUNT,
                  date: day(draft.updatedAt),
                })}
              </Text>
            </View>
            <Button
              label={t('postProperty.resume')}
              size="lg"
              fullWidth
              onPress={start}
              testID="post-resume"
            />
            <Button
              variant="ghost"
              label={t('postProperty.discard')}
              onPress={() => confirmDiscard.current?.open()}
              testID="post-discard"
            />
          </Card>
        ) : (
          <Card style={{ gap: theme.spacing.md }}>
            <View style={{ gap: theme.spacing.xs }}>
              <Text variant="title2" accessibilityRole="header">
                {t('postProperty.startTitle')}
              </Text>
              <Text variant="body" color="textMuted">
                {t('postProperty.startMessage')}
              </Text>
            </View>
            <Button
              label={t('postProperty.start')}
              icon="add-circle-outline"
              size="lg"
              fullWidth
              onPress={start}
              testID="post-start"
            />
          </Card>
        )}

        <View style={{ gap: theme.spacing.md }} testID="my-listings">
          <Text variant="title2" accessibilityRole="header">
            {t('postProperty.myListings')}
          </Text>
          {listings.isPending ? (
            <SkeletonGroup>
              <Skeleton height={90} radius="lg" />
            </SkeletonGroup>
          ) : listings.isError ? (
            <ErrorState error={listings.error} onRetry={() => void listings.refetch()} />
          ) : listings.data.length ? (
            listings.data.map((listing, index) => (
              <ListingRow key={listing.id} listing={listing} index={index} />
            ))
          ) : (
            <Text variant="body" color="textMuted" testID="my-listings-empty">
              {t('postProperty.noListings')}
            </Text>
          )}
        </View>
      </View>
      <ConfirmSheet
        ref={confirmDiscard}
        title={t('postProperty.discardTitle')}
        message={t('postProperty.discardMessage')}
        confirmLabel={t('postProperty.discard')}
        cancelLabel={t('postProperty.keepDraft')}
        destructive
        onConfirm={discard}
        testIDPrefix="post-discard"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  flex: { flex: 1 },
  start: { alignItems: 'flex-start' },
});
