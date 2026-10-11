import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { floorPlanGroups, galleryGrid, projectPhotos } from '@/api/domain/project-media';
import { statusFromId } from '@/api/domain/status';
import { isApiError } from '@/api/errors';
import { imageUrl } from '@/api/images';
import { projectQueries } from '@/api/queries';
import type { ProjectSnapshot } from '@/stores/project-snapshot';

/** Project detail data plus what the screen derives from it (photos, status, floor plans). */
export function useProjectDetail(slug: string) {
  const query = useQuery(projectQueries.detail(slug));
  const project = query.data;

  const derived = useMemo(() => {
    if (!project) return null;
    const photos = projectPhotos(project);
    const place = [project.projectLocality, project.city, project.state].filter(Boolean).join(', ');
    const snapshot: ProjectSnapshot = {
      slug: project.slugURL,
      name: project.projectName,
      image:
        photos[0]?.url ??
        imageUrl({
          type: 'project',
          projectSlug: project.slugURL,
          file: project.projectThumbnailImage,
        }),
      locality: place || null,
      price: project.projectPrice ?? null,
    };
    return {
      photos,
      gallery: galleryGrid(project),
      floorPlanGroups: floorPlanGroups(project.floorPlans),
      status: statusFromId(project.projectStatusId),
      place,
      snapshot,
    };
  }, [project]);

  const notFound = isApiError(query.error) && query.error.kind === 'not-found';
  const offline =
    Boolean(project) &&
    isApiError(query.error) &&
    (query.error.kind === 'network' || query.error.kind === 'timeout');

  return { query, project, derived, notFound, offline };
}
