import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { toListingParams, type ListingFilters } from '@/api/domain/listing';
import { getProjectListing } from '@/api/endpoints/projects';
import { isApiError } from '@/api/errors';
import { projectQueries, STALE } from '@/api/queries';
import { queryKeys } from '@/api/query-keys';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';

/** Infinite project listing for a set of filters (page size: DEFAULT_PAGE_SIZE). */
export function useProjectListing(filters: ListingFilters) {
  const params = useMemo(() => toListingParams(filters), [filters]);
  const query = useInfiniteQuery(projectQueries.listing(params));

  const projects = useMemo(
    () => query.data?.pages.flatMap((page) => page.projects) ?? [],
    [query.data],
  );
  const firstPage = query.data?.pages[0];

  return {
    ...query,
    projects,
    total: firstPage?.total,
    quickFilterCounts: firstPage?.quickFilterCounts ?? undefined,
    /** Cached results are on screen but the latest refresh failed for lack of network */
    isOfflineWithCache:
      projects.length > 0 &&
      isApiError(query.error) &&
      (query.error.kind === 'network' || query.error.kind === 'timeout'),
  };
}

/**
 * Result count for draft filters in the filters sheet ("Show N projects"). Debounced, one-row
 * request, keeps the previous number while the next one loads.
 */
export function useListingCount(filters: ListingFilters, enabled: boolean) {
  const params = useDebouncedValue(
    useMemo(() => toListingParams(filters), [filters]),
    300,
  );
  return useQuery({
    queryKey: [...queryKeys.projects.listing(params), 'count'],
    queryFn: async ({ signal }) =>
      (await getProjectListing({ ...params, page: 1, limit: 1 }, signal)).total,
    enabled,
    staleTime: STALE.listing,
    placeholderData: keepPreviousData,
  });
}
