import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { localityOptions, makeLocalityResolver } from '@/api/domain/city-projects';
import { findCity } from '@/api/domain/cities';
import { cityQueries } from '@/api/queries';
import type { ProjectSummary } from '@/api/schemas/project';

/**
 * City page data (city/get/{slug}, legacy aliases merged): header facts, the guide, and the
 * city's own project list used for the locality chips and the on-device locality filter.
 */
export function useCityPage(slug: string) {
  const query = useQuery(cityQueries.detail(slug));
  const city = query.data;
  const staticCity = findCity(slug);
  const name = city?.cityName ?? staticCity?.name ?? slug;

  const pool = useMemo(() => {
    const projects: ProjectSummary[] = city?.projectList ?? [];
    const localityOf = makeLocalityResolver(name, slug, projects);
    return {
      projects,
      localityOf,
      localities: localityOptions(projects, localityOf),
      isPending: query.isPending,
      error: query.error,
      refetch: query.refetch,
    };
  }, [city, name, slug, query.isPending, query.error, query.refetch]);

  return { query, city, name, state: city?.stateName ?? staticCity?.state, pool };
}

export type CityPage = ReturnType<typeof useCityPage>;
