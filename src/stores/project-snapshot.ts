import { projectPhotos } from '@/api/domain/project-media';
import { statusFromId, type ProjectStatusKey } from '@/api/domain/status';
import { imageUrl } from '@/api/images';
import type { ProjectDetail } from '@/api/schemas/project';

/** What the app keeps about a project on the device (saved, recently viewed) to list it offline. */
export interface ProjectSnapshot {
  slug: string;
  name: string;
  /** Full image URL */
  image: string | null;
  locality: string | null;
  price: string | null;
  /** Added Dec 2026 for the card's "By …" line; missing on projects stored before then */
  builder?: string | null;
  /** Added Dec 2026 for the card's status badge; missing on projects stored before then */
  status?: ProjectStatusKey | null;
}

/** The snapshot of a project's detail (what saving or viewing it stores). */
export function snapshotFromDetail(project: ProjectDetail): ProjectSnapshot {
  const place = [project.projectLocality, project.city, project.state].filter(Boolean).join(', ');
  return {
    slug: project.slugURL,
    name: project.projectName,
    image:
      projectPhotos(project)[0]?.url ??
      imageUrl({
        type: 'project',
        projectSlug: project.slugURL,
        file: project.projectThumbnailImage,
      }),
    locality: place || null,
    price: project.projectPrice ?? null,
    builder: project.builder?.builderName ?? null,
    status: statusFromId(project.projectStatusId)?.key ?? null,
  };
}

/**
 * Stored before builder and status were kept (Dec 2026). `null` means "the project has none",
 * so only `undefined` needs filling.
 */
export const needsDetails = (snapshot: ProjectSnapshot) =>
  snapshot.builder === undefined || snapshot.status === undefined;
