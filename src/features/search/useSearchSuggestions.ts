import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { getProjectListing } from '@/api/endpoints/projects';
import { builderQueries, STALE } from '@/api/queries';
import { queryKeys } from '@/api/query-keys';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';

import { buildSuggestions, MIN_QUERY_LENGTH } from './suggestions';

export const SEARCH_DEBOUNCE_MS = 300;
const SUGGEST_LIMIT = 8;

/**
 * Suggestions for the search box: debounced 300 ms, from 2 characters. Projects come from the
 * API (`q` + `suggest=true`); builders from the cached builder list; cities from the static list.
 */
export function useSearchSuggestions(query: string) {
  const term = useDebouncedValue(query.trim(), SEARCH_DEBOUNCE_MS);
  const enabled = term.length >= MIN_QUERY_LENGTH;
  const params = { q: term, suggest: true, limit: SUGGEST_LIMIT } as const;

  const projects = useQuery({
    queryKey: [...queryKeys.projects.listing(params), 'suggest'],
    queryFn: ({ signal }) => getProjectListing({ ...params, page: 1 }, signal),
    enabled,
    staleTime: STALE.listing,
    placeholderData: keepPreviousData,
  });
  const builders = useQuery({ ...builderQueries.list(), enabled });

  const groups = useMemo(
    () =>
      enabled
        ? buildSuggestions(term, {
            projects: projects.data?.projects ?? [],
            builders: builders.data ?? [],
          })
        : [],
    [enabled, term, projects.data, builders.data],
  );

  return {
    term,
    enabled,
    groups,
    /** Total projects matching the term (for "See all") */
    total: projects.data?.total,
    isLoading: enabled && projects.isPending,
    /** The box changed and the debounced search hasn't caught up yet */
    isTyping: query.trim() !== term,
    error: projects.error,
    retry: () => void projects.refetch(),
  };
}
