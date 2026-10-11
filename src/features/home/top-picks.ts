import type { ProjectSummary } from '@/api/schemas/project';
import { TOP_PICKS } from '@/config/home';

/**
 * The website's Top Picks rule (masterFunction.jsx → fetchTopPicksProjects), so the app shows the
 * same pick as the website on any given day:
 *   1. Pinned projects that resolve, in pinned order.
 *   2. Otherwise one builder is featured per 4-day period (rotating through rotationBuilders),
 *      and its newest Residential project is the pick. If that builder has none, the first
 *      builder in the rotation list that has one is used.
 * "Newest" = updatedAt, else createdAt, else id (normalizeTopPickProject's sortAt).
 */

export function featuredBuilderIndex(
  now: number,
  builders: readonly string[] = TOP_PICKS.rotationBuilders,
) {
  return Math.floor(now / TOP_PICKS.periodMs) % builders.length;
}

function sortValue(project: ProjectSummary): number {
  const raw = project.updatedAt ?? project.createdAt ?? project.id;
  if (typeof raw === 'number') return raw;
  const time = new Date(raw).getTime();
  return Number.isNaN(time) ? 0 : time;
}

/** Residential projects of one builder, newest first. */
export function newestResidential(projects: readonly ProjectSummary[]): ProjectSummary[] {
  return projects
    .filter((project) => project.propertyTypeName === 'Residential')
    .sort((a, b) => sortValue(b) - sortValue(a));
}

export function selectTopPicks({
  pinned,
  builderProjects,
  now,
  builders = TOP_PICKS.rotationBuilders as readonly string[],
}: {
  /** Pinned projects that resolved, in pinned order */
  pinned: readonly ProjectSummary[];
  /** Project lists by builder slug, for the rotation fallback */
  builderProjects: Readonly<Record<string, readonly ProjectSummary[]>>;
  now: number;
  builders?: readonly string[];
}): ProjectSummary[] {
  if (pinned.length) return [...pinned];

  const featured = builders[featuredBuilderIndex(now, builders)];
  let pool = featured ? newestResidential(builderProjects[featured] ?? []) : [];
  if (!pool.length) {
    for (const slug of builders) {
      pool = newestResidential(builderProjects[slug] ?? []);
      if (pool.length) break;
    }
  }
  return pool.length ? [pool[0]!] : [];
}
