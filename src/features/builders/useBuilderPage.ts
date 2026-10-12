import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { isApiError } from '@/api/errors';
import { builderQueries } from '@/api/queries';
import type { ProjectSummary } from '@/api/schemas/project';

const noLocality = () => '';

/**
 * Builder page data (builder/get/{slug}): header facts and the builder's projects. The listing
 * API has no builder filter (q is fuzzy: "ACE" matches 39 projects, ACE has 14), so the page's
 * listing filters this list on the device, like the website's builder page.
 */
export function useBuilderPage(slug: string) {
  const query = useQuery(builderQueries.detail(slug));
  const builder = query.data;
  const pool = useMemo(
    () => ({
      mode: 'all' as const,
      projects: (builder?.projectList ?? []) as readonly ProjectSummary[],
      localities: [],
      localityOf: noLocality,
      isPending: query.isPending,
      error: query.error,
      refetch: query.refetch,
    }),
    [builder, query.isPending, query.error, query.refetch],
  );
  return {
    query,
    builder,
    pool,
    notFound: isApiError(query.error) && query.error.kind === 'not-found',
  };
}

export type BuilderPage = ReturnType<typeof useBuilderPage>;
