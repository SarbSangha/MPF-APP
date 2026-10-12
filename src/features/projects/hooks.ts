import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { matchesFilters, sortProjects, statusCounts } from '@/api/domain/city-projects';
import { canonicalCitySlug, findCity } from '@/api/domain/cities';
import { toListingParams, type ListingFilters } from '@/api/domain/listing';
import { getProjectListing } from '@/api/endpoints/projects';
import { isApiError } from '@/api/errors';
import { projectQueries, STALE } from '@/api/queries';
import { queryKeys } from '@/api/query-keys';
import type { ProjectSummary } from '@/api/schemas/project';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';

import { useLocalPool, type LocalPool } from './listing-store';

/** What the listing screen needs, from either the API or a page's local pool. */
export interface ListingResult {
  projects: ProjectSummary[];
  total: number | undefined;
  quickFilterCounts: Record<string, number> | undefined;
  isPending: boolean;
  isError: boolean;
  error: unknown;
  isRefetching: boolean;
  isRefetchError: boolean;
  isFetchingNextPage: boolean;
  hasNextPage: boolean;
  fetchNextPage: () => unknown;
  refetch: () => unknown;
  /** Cached results are on screen but the latest refresh failed for lack of network */
  isOfflineWithCache: boolean;
}

const isOffline = (error: unknown) =>
  isApiError(error) && (error.kind === 'network' || error.kind === 'timeout');

/** Whether the listing comes from the page's pool instead of the API. */
export const usesPool = (pool: LocalPool | undefined, filters: ListingFilters): pool is LocalPool =>
  Boolean(pool && (pool.mode === 'all' || filters.locality));

/** City slug of a pool row, for the city filter in "all" mode (aliases resolved). */
const inCity = (project: ProjectSummary, city: string) =>
  canonicalCitySlug(project.citySlug ?? '') === city ||
  (project.cityName ?? '').trim().toLowerCase() === (findCity(city)?.name ?? city).toLowerCase();

/** Projects in the pool matching the filters, sorted on the device. */
export function filterPool(pool: LocalPool, filters: ListingFilters): ProjectSummary[] {
  return sortProjects(
    pool.projects.filter(
      (project) =>
        (pool.mode === 'all' || pool.localityOf(project) === filters.locality) &&
        (!filters.locality || pool.localityOf(project) === filters.locality) &&
        (pool.mode !== 'all' || !filters.city || inCity(project, filters.city)) &&
        matchesFilters(project, filters),
    ),
    filters.sort,
  );
}

/**
 * Infinite project listing for a set of filters (page size: DEFAULT_PAGE_SIZE). When a locality
 * is selected on a page with a local pool (city pages), results come from the pool instead.
 */
export function useProjectListing(filters: ListingFilters): ListingResult {
  const pool = useLocalPool();
  const local = usesPool(pool, filters);
  const params = useMemo(() => toListingParams(filters), [filters]);
  const query = useInfiniteQuery({ ...projectQueries.listing(params), enabled: !local });

  const remote = useMemo(
    () => query.data?.pages.flatMap((page) => page.projects) ?? [],
    [query.data],
  );
  const localProjects = useMemo(
    () => (pool && local ? filterPool(pool, filters) : []),
    [pool, local, filters],
  );
  const localCounts = useMemo(
    () =>
      pool && local ? statusCounts(filterPool(pool, { ...filters, status: undefined })) : undefined,
    [pool, local, filters],
  );

  if (pool && local) {
    const failed = !pool.isPending && Boolean(pool.error) && !pool.projects.length;
    return {
      projects: localProjects,
      total: pool.isPending && !pool.projects.length ? undefined : localProjects.length,
      quickFilterCounts: localCounts,
      isPending: pool.isPending && !pool.projects.length,
      isError: failed,
      error: pool.error,
      isRefetching: false,
      isRefetchError: Boolean(pool.error) && pool.projects.length > 0,
      isFetchingNextPage: false,
      hasNextPage: false,
      fetchNextPage: () => undefined,
      refetch: pool.refetch,
      isOfflineWithCache: pool.projects.length > 0 && isOffline(pool.error),
    };
  }

  const firstPage = query.data?.pages[0];
  return {
    projects: remote,
    total: firstPage?.total,
    quickFilterCounts: firstPage?.quickFilterCounts ?? undefined,
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
    isRefetching: query.isRefetching,
    isRefetchError: query.isRefetchError,
    isFetchingNextPage: query.isFetchingNextPage,
    hasNextPage: query.hasNextPage,
    fetchNextPage: query.fetchNextPage,
    refetch: query.refetch,
    isOfflineWithCache: remote.length > 0 && isOffline(query.error),
  };
}

/**
 * Result count for draft filters in the filters sheet ("Show N projects"). Debounced, one-row
 * request, keeps the previous number while the next one loads. Counted on the device in
 * locality mode.
 */
export function useListingCount(filters: ListingFilters, enabled: boolean) {
  const pool = useLocalPool();
  const local = usesPool(pool, filters);
  const params = useDebouncedValue(
    useMemo(() => toListingParams(filters), [filters]),
    300,
  );
  const remote = useQuery({
    queryKey: [...queryKeys.projects.listing(params), 'count'],
    queryFn: async ({ signal }) =>
      (await getProjectListing({ ...params, page: 1, limit: 1 }, signal)).total,
    enabled: enabled && !local,
    staleTime: STALE.listing,
    placeholderData: keepPreviousData,
  });
  const localCount = useMemo(
    () => (pool && local ? filterPool(pool, filters).length : undefined),
    [pool, local, filters],
  );
  return local
    ? { data: localCount, isFetching: false }
    : { data: remote.data, isFetching: remote.isFetching };
}
