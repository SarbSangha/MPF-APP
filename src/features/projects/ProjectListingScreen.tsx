import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { findCity } from '@/api/domain/cities';
import {
  CATEGORY_PRESETS,
  filtersFromParams,
  paramsFromFilters,
  type ListingFilters,
  type RouteParams,
} from '@/api/domain/listing';
import type { ProjectSummary } from '@/api/schemas/project';
import { EmptyState, ErrorState, Header, Icon, ProjectCard, Text } from '@/components/ui';
import { analytics } from '@/lib/analytics';
import { useTheme } from '@/theme';

import { FiltersSheet, type FiltersSheetHandle } from './FiltersSheet';
import { useProjectListing } from './hooks';
import { ListingHeader } from './ListingHeader';
import { ListingSkeleton } from './ListingSkeleton';
import { ListingStoreProvider, useListing } from './listing-store';
import { SortSheet, type SortSheetHandle } from './SortSheet';

const ROUTE_KEYS = ['city', 'budget', 'bhk', 'config', 'status', 'tab', 'sort', 'q'] as const;

export interface ProjectListingScreenProps {
  /** Preset from CATEGORY_PRESETS (all, residential, commercial, new-launches, plots) */
  category: string;
  title: string;
}

/**
 * The reusable projects listing: /projects/[category] today, city and SEO listing pages in
 * Sprint 2. Filters live in a per-screen store mirrored into the URL, so a filtered list can be
 * shared (/projects/all?city=noida&bhk=3-bhk).
 */
export function ProjectListingScreen({ category, title }: ProjectListingScreenProps) {
  const params = useLocalSearchParams<RouteParams>();
  const preset = CATEGORY_PRESETS[category] ?? {};
  const [base] = useState(() => filtersFromParams({}, preset));
  const [initial] = useState(() => filtersFromParams(params, preset));

  return (
    <ListingStoreProvider initial={initial} base={base}>
      <ListingView title={title} listName={category} preset={preset} />
    </ListingStoreProvider>
  );
}

const routeKey = (params: RouteParams) =>
  JSON.stringify(ROUTE_KEYS.map((key) => params[key] ?? null));

function ListingView({
  title,
  listName,
  preset,
}: {
  title: string;
  listName: string;
  preset: Partial<ListingFilters>;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const params = useLocalSearchParams<RouteParams>();
  const filters = useListing((state) => state.filters);
  const clear = useListing((state) => state.clear);
  const replace = useListing((state) => state.replace);

  // A link opened while this screen is showing (e.g. another shared filter URL) replaces the
  // filters. URL updates made by this screen itself match the store, so they're ignored.
  const incoming = routeKey(params);
  useEffect(() => {
    if (incoming !== routeKey(paramsFromFilters(filters))) {
      replace(filtersFromParams(params, preset));
    }
    // Only when the URL changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incoming]);
  const listing = useProjectListing(filters);
  const list = useRef<FlashListRef<ProjectSummary>>(null);
  const filtersSheet = useRef<FiltersSheetHandle>(null);
  const sortSheet = useRef<SortSheetHandle>(null);
  const [showBackToTop, setShowBackToTop] = useState(false);

  const scrollToTop = useCallback(() => {
    list.current?.scrollToOffset({ offset: 0, animated: true });
  }, []);

  // Mirror filters into the URL (shareable, survives reloads). Removed filters are cleared.
  useEffect(() => {
    const next = paramsFromFilters(filters);
    router.setParams(Object.fromEntries(ROUTE_KEYS.map((key) => [key, next[key]])));
  }, [filters]);

  // Announce the result count to screen readers when it changes (Android uses the live region)
  const { total } = listing;
  useEffect(() => {
    if (total === undefined) return;
    analytics.track({
      name: 'view_item_list',
      params: { listName, city: filters.city, resultCount: total },
    });
    if (Platform.OS === 'ios') {
      AccessibilityInfo.announceForAccessibility(t('listing.count', { count: total }));
    }
  }, [total, listName, filters.city, t]);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      setShowBackToTop(event.nativeEvent.contentOffset.y > height * 3);
    },
    [height],
  );

  const renderItem = useCallback(
    ({ item, index }: { item: ProjectSummary; index: number }) => (
      <ProjectCard
        project={item}
        testID={`project-card-${index}`}
        onPress={() => {
          analytics.track({
            name: 'select_item',
            params: { listName, projectSlug: item.slugURL, index },
          });
          router.push(`/project/${item.slugURL}`);
        }}
      />
    ),
    [listName],
  );

  const cityName = filters.city ? findCity(filters.city)?.name : undefined;
  const refreshError = listing.isRefetchError && !listing.isOfflineWithCache ? listing.error : null;

  const empty = useMemo(() => {
    if (listing.isPending) return <ListingSkeleton />;
    if (listing.isError && !listing.projects.length) {
      return <ErrorState error={listing.error} onRetry={() => listing.refetch()} />;
    }
    return (
      <EmptyState
        icon="search"
        title={t('listing.emptyTitle')}
        message={t('listing.emptyMessage')}
        actionLabel={t('listing.clearFilters')}
        onAction={() => {
          clear();
          scrollToTop();
        }}
      />
    );
  }, [listing, t, clear, scrollToTop]);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <Header
        title={title}
        subtitle={cityName ? t('listing.inCity', { city: cityName }) : undefined}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      />
      <FlashList
        ref={list}
        data={listing.projects}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        onScroll={onScroll}
        scrollEventThrottle={100}
        contentContainerStyle={{
          paddingHorizontal: theme.layout.screenPadding,
          paddingBottom: insets.bottom + theme.spacing.xxxl,
        }}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={
          <ListingHeader
            total={listing.total}
            quickFilterCounts={listing.quickFilterCounts}
            onOpenFilters={() => filtersSheet.current?.open()}
            onOpenSort={() => sortSheet.current?.open()}
            onChanged={scrollToTop}
            offline={listing.isOfflineWithCache}
            refreshError={refreshError}
            onRetry={() => listing.refetch()}
          />
        }
        ListEmptyComponent={empty}
        ListFooterComponent={
          listing.isFetchingNextPage ? (
            <View style={{ paddingTop: theme.spacing.md }}>
              <ListingSkeleton count={1} />
            </View>
          ) : listing.projects.length && !listing.hasNextPage ? (
            <Text
              variant="label"
              color="textMuted"
              align="center"
              style={{ padding: theme.spacing.xl }}
            >
              {t('listing.end', { count: listing.total ?? listing.projects.length })}
            </Text>
          ) : null
        }
        onEndReached={() => {
          if (listing.hasNextPage && !listing.isFetchingNextPage && !listing.isError) {
            void listing.fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.6}
        refreshControl={
          <RefreshControl
            refreshing={listing.isRefetching && !listing.isFetchingNextPage}
            onRefresh={() => void listing.refetch()}
            colors={[theme.colors.primary]}
            tintColor={theme.colors.primary}
          />
        }
        keyboardDismissMode="on-drag"
        // v2 anchors scroll position by default; with a header and paged data that makes the
        // list open part-way down. Listings always start at the top.
        maintainVisibleContentPosition={{ disabled: true }}
      />

      {showBackToTop ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('listing.backToTop')}
          onPress={scrollToTop}
          style={[
            styles.backToTop,
            theme.elevation.floating,
            {
              bottom: insets.bottom + theme.spacing.xl,
              backgroundColor: theme.colors.primary,
              borderRadius: theme.radius.pill,
              width: 56,
              height: 56,
            },
          ]}
        >
          <Icon name="arrow-up" size={24} color="onPrimary" />
        </Pressable>
      ) : null}

      <FiltersSheet ref={filtersSheet} onApplied={scrollToTop} />
      <SortSheet ref={sortSheet} onApplied={scrollToTop} />
    </View>
  );
}

function Separator() {
  const theme = useTheme();
  return <View style={{ height: theme.spacing.md }} />;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  backToTop: {
    position: 'absolute',
    right: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
