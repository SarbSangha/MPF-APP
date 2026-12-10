import { FlashList } from '@shopify/flash-list';
import { useQuery } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  filterOwnerListings,
  newestOwnerListings,
  ownerListingCard,
  ownerListingCities,
  type OwnerListingFilters,
} from '@/api/domain/owner-listings';
import { ownerListingQueries } from '@/api/queries';
import {
  Chip,
  EmptyState,
  ErrorState,
  Header,
  OwnerListingCard,
  Screen,
  Select,
  Skeleton,
  SkeletonGroup,
  Text,
} from '@/components/ui';
import { useOwnerCardLabels } from '@/hooks/useOwnerCardLabels';
import { useTheme } from '@/theme';

const ANY = '__any__';
const TYPES = ['Residential', 'Commercial'] as const;
const BEDROOMS = [1, 2, 3, 4, 5] as const;

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

/**
 * Properties posted by owners and brokers (the website's public /properties): every approved
 * listing, newest first, filtered on the phone like the website (type, city, BHK).
 */
export function OwnerListingsScreen({ initial = {} }: { initial?: OwnerListingFilters }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const labels = useOwnerCardLabels();
  const query = useQuery(ownerListingQueries.list());
  const [filters, setFilters] = useState<OwnerListingFilters>(initial);
  const all = useMemo(() => newestOwnerListings(query.data ?? []), [query.data]);
  const shown = useMemo(() => filterOwnerListings(all, filters), [all, filters]);
  const cities = useMemo(() => ownerListingCities(all), [all]);
  const set = (change: Partial<OwnerListingFilters>) =>
    setFilters((current) => ({ ...current, ...change }));

  const header = <Header title={t('ownerListings.title')} onBack={close} />;

  if (query.isPending) {
    return (
      <Screen header={header}>
        <SkeletonGroup>
          <View style={{ gap: theme.spacing.lg, paddingTop: theme.spacing.lg }}>
            <Skeleton height={40} radius="pill" />
            <Skeleton aspectRatio={1} radius="lg" />
          </View>
        </SkeletonGroup>
      </Screen>
    );
  }
  if (query.isError) {
    return (
      <Screen header={header}>
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      </Screen>
    );
  }

  const filtersBar = (
    <View style={{ gap: theme.spacing.md, paddingBottom: theme.spacing.lg }}>
      <Text variant="body" color="textMuted">
        {t('ownerListings.intro')}
      </Text>
      <View style={[styles.wrap, { gap: theme.spacing.sm }]} accessibilityRole="radiogroup">
        <Chip
          label={t('ownerListings.all')}
          selected={!filters.type}
          onPress={() => set({ type: undefined })}
          testID="owner-type-all"
        />
        {TYPES.map((type) => (
          <Chip
            key={type}
            label={t(`ownerListings.types.${type}`)}
            selected={filters.type === type}
            onPress={() =>
              set({ type, bedrooms: type === 'Commercial' ? undefined : filters.bedrooms })
            }
            testID={`owner-type-${type}`}
          />
        ))}
      </View>
      {filters.type !== 'Commercial' ? (
        <View style={[styles.wrap, { gap: theme.spacing.sm }]}>
          {BEDROOMS.map((count) => (
            <Chip
              key={count}
              label={
                count >= 5
                  ? t('ownerListings.bhkPlus', { count })
                  : t('ownerListings.bhk', { count })
              }
              selected={filters.bedrooms === count}
              onPress={() => set({ bedrooms: filters.bedrooms === count ? undefined : count })}
              testID={`owner-bhk-${count}`}
            />
          ))}
        </View>
      ) : null}
      {cities.length > 1 ? (
        <Select
          label={t('ownerListings.city')}
          value={filters.city ?? ANY}
          options={[
            { value: ANY, label: t('ownerListings.allCities') },
            ...cities.map((city) => ({ value: city, label: city })),
          ]}
          onChange={(value) => set({ city: value === ANY ? undefined : value })}
          testID="owner-city"
        />
      ) : null}
      <Text variant="label" color="textMuted" testID="owner-count">
        {t('ownerListings.count', { count: shown.length })}
      </Text>
    </View>
  );

  return (
    <Screen header={header} padded={false}>
      <FlashList
        data={shown}
        keyExtractor={(listing) => listing.id}
        ListHeaderComponent={filtersBar}
        contentContainerStyle={{
          paddingHorizontal: theme.layout.screenPadding,
          paddingTop: theme.spacing.lg,
          paddingBottom: theme.spacing.xxxl,
        }}
        ItemSeparatorComponent={() => <View style={{ height: theme.spacing.lg }} />}
        ListEmptyComponent={
          <EmptyState
            icon="home-outline"
            title={t('ownerListings.emptyTitle')}
            message={t('ownerListings.emptyMessage')}
            actionLabel={t('ownerListings.clear')}
            onAction={() => setFilters({})}
          />
        }
        renderItem={({ item, index }) => (
          <OwnerListingCard
            {...ownerListingCard(item, labels)}
            onPress={() => router.push(`/properties/${encodeURIComponent(item.id)}` as Href)}
            testID={`owner-listing-${index}`}
          />
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
});
