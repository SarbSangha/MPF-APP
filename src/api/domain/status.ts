/**
 * Project status reference data, from GET project-status (verified 2026-10-10).
 * Listing rows carry `projectStatusName`; project detail only carries `projectStatusId`.
 *
 * TODO(backend #11): include the status name on projects/get/{slug}, then drop the ID map.
 */
export type ProjectStatusKey =
  'completed' | 'ready-to-move' | 'new-launch' | 'under-construction' | 'ultra-luxury' | 'featured';

export interface ProjectStatus {
  id: number;
  key: ProjectStatusKey;
  /** Exact name the API uses; also the value for the `projectStatus` listing filter */
  apiName: string;
  /** Label shown in the app */
  label: string;
}

const STATUSES: readonly ProjectStatus[] = [
  { id: 1, key: 'completed', apiName: 'Completed', label: 'Completed' },
  { id: 2, key: 'ready-to-move', apiName: 'Ready To Move', label: 'Ready to Move' },
  { id: 3, key: 'new-launch', apiName: 'New Launched', label: 'New Launch' },
  { id: 4, key: 'under-construction', apiName: 'Under Construction', label: 'Under Construction' },
  { id: 5, key: 'ultra-luxury', apiName: 'Ultra Luxury', label: 'Ultra Luxury' },
  { id: 6, key: 'featured', apiName: 'Featured', label: 'Featured' },
];

export function statusFromId(id: number | null | undefined): ProjectStatus | undefined {
  return STATUSES.find((status) => status.id === id);
}

export function statusFromName(name: string | null | undefined): ProjectStatus | undefined {
  const clean = (name ?? '').toLowerCase().trim();
  return STATUSES.find((status) => status.apiName.toLowerCase() === clean);
}

export function allStatuses(): readonly ProjectStatus[] {
  return STATUSES;
}
