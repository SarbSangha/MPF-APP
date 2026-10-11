import { CITY_SLUG_ALIASES } from '@/api/domain/cities';
import { isHiddenBuilder } from '@/api/domain/hidden';
import { STATIC_CITIES } from '@/api/domain/static-cities';
import type { BuilderListItem } from '@/api/schemas/catalog';
import type { ProjectSummary } from '@/api/schemas/project';

/**
 * Grouped search suggestions. The API's `suggest=true` returns projects only (backend item #20),
 * so builders and cities are matched on the device against cached lists, and localities come
 * from the matching projects (incomplete until the backend endpoint exists).
 */
export type SuggestionKind = 'project' | 'builder' | 'locality' | 'city';

export interface Suggestion {
  kind: SuggestionKind;
  /** Stable key for lists */
  id: string;
  label: string;
  /** Secondary line, e.g. "Sector 12, Noida · ACE" */
  meta?: string;
  /** App route to open */
  href: string;
  /** [start, end) of the matched text in `label`, for highlighting */
  match?: [number, number];
}

export interface SuggestionGroup {
  kind: SuggestionKind;
  items: Suggestion[];
}

export const MIN_QUERY_LENGTH = 2;
const LIMITS: Record<SuggestionKind, number> = { project: 6, builder: 4, locality: 4, city: 3 };
const ORDER: SuggestionKind[] = ['project', 'builder', 'locality', 'city'];

export function normalize(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Where `query` appears in `label` (case-insensitive), preferring the start of a word. */
export function findMatch(label: string, query: string): [number, number] | undefined {
  const haystack = label.toLowerCase();
  const needle = normalize(query);
  if (!needle) return undefined;
  let index = haystack.indexOf(needle);
  while (index > 0 && /[a-z0-9]/.test(haystack[index - 1] ?? '')) {
    const next = haystack.indexOf(needle, index + 1);
    if (next === -1) break;
    index = next;
  }
  return index === -1 ? undefined : [index, index + needle.length];
}

/**
 * Higher is better; -1 means no match. Word-start matches rank above mid-word matches
 * ("ACE" before "Grace"), and earlier matches above later ones.
 */
function rank(label: string, query: string): number {
  const match = findMatch(label, query);
  if (!match) return -1;
  const [start] = match;
  const wordStart = start === 0 || /\s|[-(,]/.test(label[start - 1] ?? '');
  return (wordStart ? 2000 : 1000) - Math.min(start, 999);
}

export function buildSuggestions(
  query: string,
  {
    projects,
    builders,
  }: { projects: readonly ProjectSummary[]; builders: readonly BuilderListItem[] },
): SuggestionGroup[] {
  const q = normalize(query);
  if (q.length < MIN_QUERY_LENGTH) return [];

  const projectItems: Suggestion[] = projects.slice(0, LIMITS.project).map((project) => ({
    kind: 'project',
    id: `project:${project.slugURL}`,
    label: project.projectName,
    meta:
      [project.projectLocality, project.cityName].filter(Boolean).join(', ') +
      (project.builderName ? ` · ${project.builderName}` : ''),
    href: `/project/${project.slugURL}`,
    match: findMatch(project.projectName, q),
  }));

  const builderItems: Suggestion[] = builders
    .filter((builder) => !isHiddenBuilder({ slug: builder.slugUrl, name: builder.builderName }))
    .map((builder) => ({ builder, score: rank(builder.builderName.trim(), q) }))
    .filter(({ score }) => score >= 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, LIMITS.builder)
    .map(({ builder }) => {
      const label = builder.builderName.trim();
      return {
        kind: 'builder' as const,
        id: `builder:${builder.slugUrl}`,
        label,
        meta: 'Builder',
        href: `/builder/${builder.slugUrl}`,
        match: findMatch(label, q),
      };
    });

  const seenLocalities = new Set<string>();
  const localityItems: Suggestion[] = [];
  for (const project of projects) {
    const locality = project.projectLocality?.trim();
    const city = project.citySlug ?? undefined;
    if (!locality || !city || !findMatch(locality, q)) continue;
    const key = `${normalize(locality)}|${city}`;
    if (seenLocalities.has(key)) continue;
    seenLocalities.add(key);
    localityItems.push({
      kind: 'locality',
      id: `locality:${key}`,
      label: locality,
      meta: project.cityName ?? undefined,
      href: `/projects/all?city=${encodeURIComponent(city)}&q=${encodeURIComponent(locality)}`,
      match: findMatch(locality, q),
    });
    if (localityItems.length >= LIMITS.locality) break;
  }

  // Cities, including aliases people still type ("gurgaon" → Gurugram)
  const aliasTargets = Object.entries(CITY_SLUG_ALIASES)
    .filter(([alias]) => alias.startsWith(q))
    .map(([, target]) => target);
  const cityItems: Suggestion[] = STATIC_CITIES.map((city) => ({
    city,
    score: aliasTargets.includes(city.slug) ? 3000 : rank(city.name, q),
  }))
    .filter(({ score }) => score >= 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, LIMITS.city)
    .map(({ city }) => ({
      kind: 'city',
      id: `city:${city.slug}`,
      label: city.name,
      meta: city.state || undefined,
      href: `/projects/all?city=${city.slug}`,
      match: findMatch(city.name, q),
    }));

  const groups: Record<SuggestionKind, Suggestion[]> = {
    project: projectItems,
    builder: builderItems,
    locality: localityItems,
    city: cityItems,
  };
  return ORDER.filter((kind) => groups[kind].length).map((kind) => ({
    kind,
    items: groups[kind],
  }));
}

/** NCR first, then the largest markets — shortcut chips when the search box is empty. */
export const POPULAR_CITY_SLUGS = [
  'noida',
  'gurugram',
  'greater-noida',
  'noida-extension',
  'ghaziabad',
  'delhi',
  'faridabad',
  'mumbai',
  'pune',
  'bangalore',
] as const;
