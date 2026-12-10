import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import {
  floorPlanGroups,
  galleryGrid,
  heroPhotos,
  projectPhotos,
} from '@/api/domain/project-media';
import { statusFromId } from '@/api/domain/status';
import { isApiError } from '@/api/errors';
import { projectQueries } from '@/api/queries';
import { useIsOffline } from '@/lib/network';
import { snapshotFromDetail } from '@/stores/project-snapshot';

/** Project detail data plus what the screen derives from it (photos, status, floor plans). */
export function useProjectDetail(slug: string) {
  const query = useQuery(projectQueries.detail(slug));
  const deviceOffline = useIsOffline();
  const project = query.data;

  const derived = useMemo(() => {
    if (!project) return null;
    const photos = projectPhotos(project);
    const place = [project.projectLocality, project.city, project.state].filter(Boolean).join(', ');
    const status = statusFromId(project.projectStatusId);
    const snapshot = snapshotFromDetail(project);
    return {
      photos,
      heroPhotos: heroPhotos(project),
      gallery: galleryGrid(project),
      floorPlanGroups: floorPlanGroups(project.floorPlans),
      status,
      place,
      snapshot,
    };
  }, [project]);

  const notFound = isApiError(query.error) && query.error.kind === 'not-found';
  const offline = Boolean(project) && deviceOffline;

  return { query, project, derived, notFound, offline };
}
