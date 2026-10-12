import { useQueries, useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { getProjectListing } from '@/api/endpoints/projects';
import { blogQueries, builderQueries, catalogQueries, STALE } from '@/api/queries';
import { queryKeys } from '@/api/query-keys';
import { TOP_PICKS } from '@/config/home';

import { selectTopPicks } from './top-picks';

const FEATURED_LIMIT = 10;

/** New launches for the selected city (all cities when none is chosen). */
export function useFeaturedLaunches(city: string | null) {
  const params = { quick: 'new', city: city ?? undefined, limit: FEATURED_LIMIT } as const;
  return useQuery({
    queryKey: [...queryKeys.projects.listing(params), 'home'],
    queryFn: async ({ signal }) =>
      (await getProjectListing({ ...params, page: 1 }, signal)).projects,
    staleTime: STALE.listing,
  });
}

/**
 * Top Picks exactly as the website chooses them (see top-picks.ts). Pinned projects are fetched
 * as listing rows with the API's `slug` pin; the builder rotation is only fetched if none resolve.
 */
export function useTopPicks() {
  // The rotation period is read once per Home visit, so the pick can't change mid-session
  const [now] = useState(() => Date.now());
  const pinned = useQueries({
    queries: TOP_PICKS.pinnedSlugs.map((slug) => ({
      queryKey: [...queryKeys.projects.listing({ slug, limit: 1 }), 'top-pick'],
      queryFn: async ({ signal }: { signal: AbortSignal }) => {
        const page = await getProjectListing({ slug, limit: 1, page: 1 }, signal);
        const first = page.projects[0];
        return first?.slugURL === slug ? first : null;
      },
      staleTime: STALE.detail,
    })),
  });
  const pinnedDone = pinned.every((query) => !query.isPending);
  const pinnedProjects = pinned.flatMap((query) => (query.data ? [query.data] : []));
  const needFallback = pinnedDone && pinnedProjects.length === 0;

  const builders = useQueries({
    queries: TOP_PICKS.rotationBuilders.map((slug) => ({
      ...builderQueries.detail(slug),
      enabled: needFallback,
    })),
  });

  // Cheap to compute, so no memo: recomputed whenever any of the queries above changes
  const picks = pinnedDone
    ? selectTopPicks({
        pinned: pinnedProjects,
        builderProjects: Object.fromEntries(
          TOP_PICKS.rotationBuilders.map((slug, index) => [
            slug,
            builders[index]?.data?.projectList ?? [],
          ]),
        ),
        now,
      })
    : [];

  const isPending = !pinnedDone || (needFallback && builders.some((q) => q.isPending));
  const error = picks.length ? null : (pinned.find((q) => q.error)?.error ?? null);
  return {
    picks,
    isPending,
    error,
    refetch: () => {
      pinned.forEach((q) => void q.refetch());
      if (needFallback) builders.forEach((q) => void q.refetch());
    },
  };
}

export function useTestimonials() {
  return useQuery(catalogQueries.testimonials());
}

/** The 3 newest blog posts, as on the website's Home. */
export function useLatestArticles() {
  return useQuery(blogQueries.latest(3));
}
