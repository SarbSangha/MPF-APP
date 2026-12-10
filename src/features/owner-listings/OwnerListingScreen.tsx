import { useQuery } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatSqft, ownerListingArea, ownerListingCard } from '@/api/domain/owner-listings';
import { formatRupees } from '@/api/domain/post-property';
import { listingPhotoUrl } from '@/api/listings';
import { ownerListingQueries } from '@/api/queries';
import {
  Badge,
  Button,
  Card,
  Chip,
  ErrorState,
  Header,
  Icon,
  Image,
  Screen,
  Skeleton,
  SkeletonGroup,
  Text,
} from '@/components/ui';
import { useOwnerCardLabels } from '@/hooks/useOwnerCardLabels';
import { useTheme } from '@/theme';

const close = () => (router.canGoBack() ? router.back() : router.replace('/properties' as Href));

function Fact({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.fact, { gap: theme.spacing.xxs }]}>
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
      <Text variant="label">{value}</Text>
    </View>
  );
}

/**
 * One approved owner / broker listing (the website's /properties/{slug}-{id}): photos, price,
 * place, the facts, description, amenities, features and nearby places, and Enquire. The
 * lister's own phone and email are not shown: buyers enquire through My Property Fact.
 */
export function OwnerListingScreen({ id }: { id: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const labels = useOwnerCardLabels();
  const query = useQuery(ownerListingQueries.detail(id));
  const [photo, setPhoto] = useState(0);

  if (query.isPending) {
    return (
      <Screen header={<Header title="" onBack={close} />}>
        <SkeletonGroup>
          <View style={{ gap: theme.spacing.lg, paddingTop: theme.spacing.lg }}>
            <Skeleton aspectRatio={4 / 3} radius="lg" />
            <Skeleton height={28} radius="sm" />
            <Skeleton height={120} radius="lg" />
          </View>
        </SkeletonGroup>
      </Screen>
    );
  }
  if (query.isError) {
    return (
      <Screen header={<Header title="" onBack={close} />}>
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      </Screen>
    );
  }

  const listing = query.data;
  const card = ownerListingCard(listing, labels);
  const photos = listing.imageUrls
    .map((path) => listingPhotoUrl(listing.id, path))
    .filter((url): url is string => Boolean(url));
  const area = ownerListingArea(listing);
  const floor = listing.floorNo ?? listing.floorNumber;
  const facts: [string, string | null][] = [
    [
      t('ownerListings.facts.type'),
      [listing.listingType, listing.subType].filter(Boolean).join(' · ') || null,
    ],
    [t('ownerListings.facts.status'), listing.status?.trim() || null],
    [t('ownerListings.facts.bedrooms'), listing.bedrooms ? String(listing.bedrooms) : null],
    [t('ownerListings.facts.bathrooms'), listing.bathrooms ? String(listing.bathrooms) : null],
    [t('ownerListings.facts.balconies'), listing.balconies ? String(listing.balconies) : null],
    [area ? t(`ownerListings.area.${area.label}`) : '', area ? formatSqft(area.sqft) : null],
    [
      t('ownerListings.facts.floor'),
      floor !== null && floor !== undefined
        ? listing.totalFloors
          ? t('ownerListings.floorOf', { floor, total: listing.totalFloors })
          : String(floor)
        : null,
    ],
    [t('ownerListings.facts.facing'), listing.facing?.trim() || null],
    [
      t('ownerListings.facts.furnishing'),
      (listing.furnishingLevel ?? listing.furnished)?.trim() || null,
    ],
    [t('ownerListings.facts.parking'), (listing.parkingType ?? listing.parking)?.trim() || null],
    [t('ownerListings.facts.age'), listing.ageOfConstruction?.trim() || null],
    [t('ownerListings.facts.possession'), listing.possession?.trim() || null],
    [t('ownerListings.facts.occupancy'), listing.occupancy?.trim() || null],
    [
      t('ownerListings.facts.pricePerSqft'),
      listing.pricePerSqft ? formatRupees(listing.pricePerSqft) : null,
    ],
    [
      t('ownerListings.facts.maintenance'),
      (listing.maintenanceCam ?? listing.maintenanceCharges)
        ? formatRupees((listing.maintenanceCam ?? listing.maintenanceCharges)!)
        : null,
    ],
    [t('ownerListings.facts.ownership'), listing.ownershipType?.trim() || null],
  ];
  const enquire = () =>
    router.push(`/enquiry?listing=${encodeURIComponent(listing.id)}&source=owner_listing` as Href);

  return (
    <Screen
      scroll
      padded={false}
      header={<Header title={card.title} onBack={close} />}
      footer={
        <View
          style={{
            padding: theme.layout.screenPadding,
            borderTopWidth: theme.layout.hairline,
            borderTopColor: theme.colors.border,
            backgroundColor: theme.colors.surface,
          }}
        >
          <Button
            variant="accent"
            size="lg"
            fullWidth
            icon="chatbubble-ellipses"
            label={t('ownerListings.enquire')}
            onPress={enquire}
            testID="owner-enquire"
          />
        </View>
      }
      testID="owner-listing"
    >
      {photos.length ? (
        <View>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(event) =>
              setPhoto(Math.round(event.nativeEvent.contentOffset.x / Math.max(width, 1)))
            }
            accessibilityLabel={t('ownerListings.photos', { count: photos.length })}
          >
            {photos.map((uri, index) => (
              <Image
                key={uri}
                uri={uri}
                alt={t('ownerListings.photoOf', { index: index + 1, total: photos.length })}
                style={{ width, aspectRatio: 4 / 3 }}
              />
            ))}
          </ScrollView>
          {photos.length > 1 ? (
            <View
              style={[
                styles.counter,
                {
                  right: theme.spacing.md,
                  bottom: theme.spacing.md,
                  paddingHorizontal: theme.spacing.sm,
                  paddingVertical: theme.spacing.xxs,
                  borderRadius: theme.radius.pill,
                  backgroundColor: theme.colors.photoScrim,
                },
              ]}
            >
              <Text variant="caption" color="onPhoto">
                {`${photo + 1} / ${photos.length}`}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={{ padding: theme.layout.screenPadding, gap: theme.spacing.lg }}>
        <View style={{ gap: theme.spacing.xs }}>
          <View style={[styles.row, styles.wrapRow, { gap: theme.spacing.sm }]}>
            {card.tag ? <Badge label={card.tag} kind="readyToMove" /> : null}
            {listing.reraId?.trim() ? (
              <Badge label={`RERA: ${listing.reraId.trim()}`} kind="rera" />
            ) : null}
          </View>
          <Text variant="priceLarge" testID="owner-price">
            {card.price ?? card.priceOnRequest}
          </Text>
          <Text variant="title2" accessibilityRole="header">
            {card.title}
          </Text>
          {listing.projectName?.trim() ? (
            <Text variant="label" color="textMuted">
              {[listing.projectName.trim(), listing.builderName?.trim()]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          ) : null}
          <View style={[styles.row, { gap: theme.spacing.xxs }]}>
            <Icon name="location-outline" size={16} color="textMuted" />
            <Text variant="body" color="textMuted" style={styles.shrink}>
              {[listing.address?.trim(), listing.locality?.trim(), listing.city?.trim()]
                .filter(Boolean)
                .join(', ')}
            </Text>
          </View>
        </View>

        <Card style={[styles.row, styles.wrapRow, { gap: theme.spacing.lg }]}>
          {facts
            .filter((fact): fact is [string, string] => Boolean(fact[0] && fact[1]))
            .map(([label, value]) => (
              <Fact key={label} label={label} value={value} />
            ))}
        </Card>

        {listing.description?.trim() ? (
          <View style={{ gap: theme.spacing.sm }}>
            <Text variant="title3" accessibilityRole="header">
              {t('ownerListings.about')}
            </Text>
            <Text variant="body">{listing.description.trim()}</Text>
          </View>
        ) : null}

        {[
          ['amenities', listing.amenityNames],
          ['features', listing.featureNames],
        ].map(([key, names]) =>
          (names as string[]).length ? (
            <View key={key as string} style={{ gap: theme.spacing.sm }}>
              <Text variant="title3" accessibilityRole="header">
                {t(`ownerListings.${key as 'amenities' | 'features'}`)}
              </Text>
              <View style={[styles.row, styles.wrapRow, { gap: theme.spacing.sm }]}>
                {(names as string[]).map((name) => (
                  <Chip key={name} label={name} />
                ))}
              </View>
            </View>
          ) : null,
        )}

        {listing.nearbyBenefits.length ? (
          <View style={{ gap: theme.spacing.sm }}>
            <Text variant="title3" accessibilityRole="header">
              {t('ownerListings.nearby')}
            </Text>
            {listing.nearbyBenefits.map((benefit) => (
              <View
                key={benefit.id ?? benefit.benefitName}
                style={[styles.row, { gap: theme.spacing.sm }]}
              >
                <Icon name="navigate-outline" size={16} color="primary" />
                <Text variant="body" style={styles.shrink}>
                  {benefit.distance
                    ? t('ownerListings.nearbyKm', {
                        place: benefit.benefitName ?? '',
                        km: benefit.distance,
                      })
                    : benefit.benefitName}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  wrapRow: { flexWrap: 'wrap' },
  shrink: { flexShrink: 1 },
  fact: { minWidth: 120 },
  counter: { position: 'absolute' },
});
