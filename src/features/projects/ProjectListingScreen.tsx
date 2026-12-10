import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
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
  filtersFromParams,
  paramsFromFilters,
  ROUTE_KEYS,
  type ListingFilters,
  type LockableKey,
  type RouteParams,
} from '@/api/domain/listing';
import type { ProjectSummary } from '@/api/schemas/project';
import { EmptyState, ErrorState, Icon, ProjectCard, SearchHeader, Text } from '@/components/ui';
import { useOpenProject } from '@/hooks/useOpenProject';
import { analytics } from '@/lib/analytics';
import { perf } from '@/lib/perf';
import { useTheme } from '@/theme';

import { FiltersSheet, type FiltersSheetHandle } from './FiltersSheet';
import { useProjectListing } from './hooks';
import { ListingHeader, ListingToolbar } from './ListingHeader';
import { ListingSkeleton } from './ListingSkeleton';
import { ListingStoreProvider, useListing, type LocalPool } from './listing-store';
import { SortSheet, type SortSheetHandle } from './SortSheet';

export interface ProjectListingScreenProps {
  /** Analytics list name (view_item_list, select_item) */
  listName: string;
  title: string;
  /** Defaults to "in {city}" when the city is a removable filter */
  subtitle?: string;
  /** Filters the page starts from; "Clear all" returns here */
  preset?: Partial<ListingFilters>;
  /** Filters the page fixes (the city on city and SEO pages) */
  locked?: readonly LockableKey[];
  /** Above the toolbar: page intro, city header */
  intro?: ReactElement;
  /** After the last result: SEO content, FAQs */
  outro?: ReactElement;
  emptyTitle?: string;
  emptyMessage?: string;
  /** The page's own project list, for the on-device locality filter (city pages) */
  pool?: LocalPool;
}

/**
 * The reusable projects listing: /projects/[category], city pages and city × type SEO pages.
 * Filters live in a per-screen store mirrored into the URL, so a filtered list can be shared
 * (/projects/all?city=noida&bhk=3-bhk). Locked filters (the page's city) stay out of the URL.
 */
export function ProjectListingScreen({
  preset = EMPTY_PRESET,
  locked = NO_LOCKS,
  pool,
  ...props
}: ProjectListingScreenProps) {
  const params = useLocalSearchParams<RouteParams>();
  const [base] = useState(() => filtersFromParams({}, preset));
  const [initial] = useState(() => filtersFromParams(params, preset, locked));

  return (
    <ListingStoreProvider initial={initial} base={base} locked={locked} pool={pool}>
      <ListingView {...props} preset={preset} locked={locked} />
    </ListingStoreProvider>
  );
}

const EMPTY_PRESET: Partial<ListingFilters> = {};
const NO_LOCKS: readonly LockableKey[] = [];

const routeKey = (params: RouteParams, keys: readonly (typeof ROUTE_KEYS)[number][]) =>
  JSON.stringify(keys.map((key) => params[key] ?? null));

function ListingView({
  title,
  subtitle,
  listName,
  preset,
  locked,
  intro,
  outro,
  emptyTitle,
  emptyMessage,
}: Omit<ProjectListingScreenProps, 'pool' | 'preset' | 'locked'> & {
  preset: Partial<ListingFilters>;
  locked: readonly LockableKey[];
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
  const urlKeys = useMemo(
    () => ROUTE_KEYS.filter((key) => !(locked as readonly string[]).includes(key)),
    [locked],
  );
  const incoming = routeKey(params, urlKeys);
  useEffect(() => {
    if (incoming !== routeKey(paramsFromFilters(filters, locked), urlKeys)) {
      replace(filtersFromParams(params, preset, locked));
    }
    // Only when the URL changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incoming]);
  const listing = useProjectListing(filters);
  const loaded = listing.projects.length;
  useEffect(() => {
    if (loaded) perf.mark('listing_items', String(loaded));
  }, [loaded]);
  const openProject = useOpenProject();
  const list = useRef<FlashListRef<ProjectSummary>>(null);
  const filtersSheet = useRef<FiltersSheetHandle>(null);
  const sortSheet = useRef<SortSheetHandle>(null);
  const [showBackToTop, setShowBackToTop] = useState(false);

  const scrollToTop = useCallback(() => {
    list.current?.scrollToOffset({ offset: 0, animated: true });
  }, []);

  // Mirror filters into the URL (shareable, survives reloads). Removed filters are cleared.
  useEffect(() => {
    const next = paramsFromFilters(filters, locked);
    router.setParams(Object.fromEntries(urlKeys.map((key) => [key, next[key]])));
  }, [filters, locked, urlKeys]);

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
          openProject(item.slugURL);
        }}
      />
    ),
    [listName, openProject],
  );

  const cityName =
    filters.city && !locked.includes('city') ? findCity(filters.city)?.name : undefined;
  const refreshError = listing.isRefetchError && !listing.isOfflineWithCache ? listing.error : null;

  const empty = useMemo(() => {
    if (listing.isPending) return <ListingSkeleton />;
    if (listing.isError && !listing.projects.length) {
      return <ErrorState error={listing.error} onRetry={() => listing.refetch()} />;
    }
    return (
      <EmptyState
        icon="search"
        title={emptyTitle ?? t('listing.emptyTitle')}
        message={emptyMessage ?? t('listing.emptyMessage')}
        actionLabel={t('listing.clearFilters')}
        onAction={() => {
          clear();
          scrollToTop();
        }}
      />
    );
  }, [listing, t, clear, scrollToTop, emptyTitle, emptyMessage]);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <SearchHeader
        placeholder={t('listing.searchPlaceholder')}
        query={filters.q}
        onSearchPress={() => router.push('/search')}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        backLabel={t('common.back')}
        actions={[
          {
            icon: 'heart-outline',
            accessibilityLabel: t('listing.savedProjects'),
            onPress: () => router.push('/saved'),
          },
        ]}
      />
      <ListingToolbar
        onOpenFilters={(section) => filtersSheet.current?.open(section)}
        onOpenSort={() => sortSheet.current?.open()}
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
          <>
            {intro}
            <ListingHeader
              total={listing.total}
              title={title}
              subtitle={
                subtitle ?? (cityName ? t('listing.inCity', { city: cityName }) : undefined)
              }
              quickFilterCounts={listing.quickFilterCounts}
              onChanged={scrollToTop}
              offline={listing.isOfflineWithCache}
              refreshError={refreshError}
              onRetry={() => listing.refetch()}
            />
          </>
        }
        ListEmptyComponent={empty}
        ListFooterComponent={
          <>
            {listing.isFetchingNextPage ? (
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
            ) : null}
            {outro && !listing.hasNextPage && !listing.isPending ? (
              <View style={{ paddingTop: theme.spacing.xl }}>{outro}</View>
            ) : null}
          </>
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
