import { router, type Href } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatRupees, listingTitle, STEP_COUNT } from '@/api/domain/post-property';
import { listingService, type ListingStatus, type MyListing } from '@/api/listings';
import { portalPersona } from '@/api/domain/portal';
import {
  Badge,
  Button,
  Card,
  Chip,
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
  useToast,
  type ConfirmSheetHandle,
} from '@/components/ui';
import { authSession, useAuthStore } from '@/stores/auth-store';
import { useListingDraftStore } from '@/stores/listing-draft-store';
import { useTheme } from '@/theme';

import { DashboardHero, PortfolioStats, RecentActivity } from './OwnerDashboard';
import { myListingsKey, useMyListings } from './useMyListings';

const STATUS_BADGE: Record<ListingStatus, BadgeKind> = {
  DRAFT: 'neutral',
  PENDING: 'underConstruction',
  APPROVED: 'readyToMove',
  REJECTED: 'neutral',
  REQUIRES_CHANGES: 'newLaunch',
};

/** My listings' status chips (the website's counts bar): all, then each status present */
const FILTERS = ['all', 'APPROVED', 'PENDING', 'DRAFT', 'REQUIRES_CHANGES', 'REJECTED'] as const;
type ListingFilter = (typeof FILTERS)[number];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (at: number) => {
  const date = new Date(at);
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
};

/** One listing on My listings: the website's card, with Edit (Continue for a draft) and Delete. */
function ListingRow({
  listing,
  index,
  onDelete,
}: {
  listing: MyListing;
  index: number;
  onDelete: (listing: MyListing) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const place = [listing.locality, listing.city].filter(Boolean).join(', ');
  const status = t(`postProperty.status.${listing.status}`);
  const draft = listing.status === 'DRAFT';
  return (
    <Card
      style={{ padding: theme.spacing.md, gap: theme.spacing.md }}
      testID={`my-listing-${index}`}
    >
      <View
        accessible
        accessibilityLabel={[listing.title, place, status, listing.rejectionReason]
          .filter(Boolean)
          .join('. ')}
        style={[styles.row, { gap: theme.spacing.md }]}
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
          {place ? (
            <Text variant="caption" color="textMuted" numberOfLines={1}>
              {place}
            </Text>
          ) : null}
          {listing.totalPrice ? (
            <Text variant="label">{formatRupees(listing.totalPrice)}</Text>
          ) : null}
          {listing.submittedAt ? (
            <Text variant="caption" color="textMuted">
              {t(draft ? 'postProperty.updatedOn' : 'postProperty.submittedOn', {
                date: day(listing.submittedAt),
              })}
            </Text>
          ) : null}
          <View style={styles.start}>
            <Badge label={status} kind={STATUS_BADGE[listing.status]} />
          </View>
        </View>
      </View>
      {listing.rejectionReason ? (
        <Text variant="label" color="danger">
          {t('postProperty.rejectionReason', { reason: listing.rejectionReason })}
        </Text>
      ) : null}
      <View style={[styles.actions, { gap: theme.spacing.sm }]}>
        <Button
          variant="secondary"
          dense
          icon="create-outline"
          label={t(draft ? 'postProperty.continueDraft' : 'postProperty.editListing')}
          accessibilityHint={listing.title}
          onPress={() => router.push(`/post-listing?id=${encodeURIComponent(listing.id)}` as Href)}
          testID={`my-listing-${index}-edit`}
        />
        {listing.status === 'APPROVED' ? (
          <Button
            variant="ghost"
            dense
            icon="eye-outline"
            label={t('postProperty.viewLive')}
            accessibilityHint={listing.title}
            onPress={() => router.push(`/properties/${encodeURIComponent(listing.id)}` as Href)}
            testID={`my-listing-${index}-live`}
          />
        ) : null}
        <Button
          variant="ghost"
          dense
          icon="trash-outline"
          label={t('postProperty.deleteListing')}
          accessibilityHint={listing.title}
          onPress={() => onDelete(listing)}
          testID={`my-listing-${index}-delete`}
        />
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
  const queryClient = useQueryClient();
  const toast = useToast();
  const confirmDiscard = useRef<ConfirmSheetHandle>(null);
  const confirmDelete = useRef<ConfirmSheetHandle>(null);
  const [deleting, setDeleting] = useState<MyListing | null>(null);
  const [filter, setFilter] = useState<ListingFilter>('all');
  const askDelete = (listing: MyListing) => {
    setDeleting(listing);
    confirmDelete.current?.open();
  };
  const remove = async () => {
    const listing = deleting;
    if (!listing) return;
    try {
      await authSession().withAuth((token) => listingService().remove(token, listing.id));
      toast({ message: t('postProperty.deleted'), kind: 'success' });
    } catch (error) {
      toast({
        message: error instanceof Error ? error.message : t('errors.unexpected'),
        kind: 'error',
      });
    } finally {
      setDeleting(null);
      await queryClient.invalidateQueries({ queryKey: myListingsKey(user?.id) });
    }
  };
  const start = () => router.push('/post-listing' as Href);

  const header = (
    <Header
      title={t('postProperty.title')}
      subtitle={
        user
          ? t('postProperty.postingAs', {
              role: t(`ownerAuth.persona.${portalPersona(user.userType)}.title`),
            })
          : undefined
      }
    />
  );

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
        <DashboardHero user={user} />
        <PortfolioStats userId={user.id} onShowListings={setFilter} />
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
            <>
              <View style={[styles.actions, { gap: theme.spacing.sm }]}>
                {FILTERS.map((key) => {
                  const count =
                    key === 'all'
                      ? listings.data.length
                      : listings.data.filter((listing) => listing.status === key).length;
                  if (key !== 'all' && !count) return null;
                  return (
                    <Chip
                      key={key}
                      label={`${t(key === 'all' ? 'postProperty.allListings' : `postProperty.status.${key}`)} · ${count}`}
                      selected={filter === key}
                      onPress={() => setFilter(key)}
                      testID={`my-listings-filter-${key}`}
                    />
                  );
                })}
              </View>
              {listings.data
                .filter((listing) => filter === 'all' || listing.status === filter)
                .map((listing, index) => (
                  <ListingRow
                    key={listing.id}
                    listing={listing}
                    index={index}
                    onDelete={askDelete}
                  />
                ))}
            </>
          ) : (
            <Text variant="body" color="textMuted" testID="my-listings-empty">
              {t('postProperty.noListings')}
            </Text>
          )}
        </View>
        {listings.data ? <RecentActivity listings={listings.data} /> : null}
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
      <ConfirmSheet
        ref={confirmDelete}
        title={t('postProperty.deleteTitle')}
        message={deleting ? `${deleting.title}\n\n${t('postProperty.deleteMessage')}` : ''}
        confirmLabel={t('postProperty.deleteListing')}
        cancelLabel={t('profile.cancel')}
        destructive
        onConfirm={() => void remove()}
        testIDPrefix="post-delete"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  flex: { flex: 1 },
  start: { alignItems: 'flex-start' },
  actions: { flexDirection: 'row', flexWrap: 'wrap' },
});
