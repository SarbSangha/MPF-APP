import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { priceRangeProjects, similarProjects, SIMILAR_SHOWN } from '@/api/domain/project-sections';
import { STATIC_CITIES } from '@/api/domain/static-cities';
import { cityQueries } from '@/api/queries';
import type { ProjectDetail } from '@/api/schemas/project';

/**
 * Similar projects and projects in the same price range, from the city's own project list
 * (city/get, already used by city pages), never the 1.16 MB full list. Projects without a city
 * get neither (agreed in Sprint 3).
 */
export function useRelatedProjects(
  project: Pick<ProjectDetail, 'id' | 'city' | 'propertyTypeName' | 'projectPrice'> | undefined,
) {
  const cityName = project?.city?.trim().toLowerCase();
  const citySlug = cityName
    ? STATIC_CITIES.find((city) => city.name.toLowerCase() === cityName)?.slug
    : undefined;
  const city = useQuery({ ...cityQueries.detail(citySlug ?? ''), enabled: Boolean(citySlug) });
  const pool = city.data?.projectList;
  return useMemo(
    () => ({
      citySlug,
      similar: pool && project ? similarProjects(pool, project).slice(0, SIMILAR_SHOWN) : [],
      priceRange: pool && project ? priceRangeProjects(pool, project) : [],
    }),
    [citySlug, pool, project],
  );
}
