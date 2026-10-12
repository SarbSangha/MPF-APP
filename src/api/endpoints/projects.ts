import { api } from '../client';
import { latestPropertyIndex } from '../domain/blog';
import { budgetApiValue, type BudgetKey } from '../domain/budget';
import { canonicalCitySlug, findCity } from '../domain/cities';
import { isHiddenProject, isHiddenProjectSlug } from '../domain/hidden';
import { allStatuses, type ProjectStatusKey } from '../domain/status';
import {
  projectDetailSchema,
  projectListingPageSchema,
  type ProjectDetail,
  type ProjectListingPage,
  type ProjectSummary,
} from '../schemas/project';
import { notFound, orNotFound } from './shared';

export type ListingTab = 'all' | 'residential' | 'commercial';
export type QuickFilter = 'ready' | 'new' | 'under-construction' | 'ultra-luxury';
export type ListingSort = 'relevance' | 'price-low' | 'price-high' | 'newest';

/** Filters for get-projects-in-parts. Values verified against the API on 2026-10-10. */
export interface ProjectListingParams {
  /** 1-based */
  page?: number;
  limit?: number;
  tab?: ListingTab;
  /** City slug; aliases are resolved (gurgaon → gurugram) */
  city?: string;
  budget?: BudgetKey;
  /** "1 RK", "1 BHK" … "5 BHK", "Villa", "Plots" */
  bhkType?: string;
  /** Commercial unit: office, shops, showroom, food-court, kiosk, restaurant, sco-plots */
  configType?: string;
  status?: ProjectStatusKey;
  quick?: QuickFilter;
  sort?: ListingSort;
  /** Free-text search over project, builder and locality */
  q?: string;
  /** Lighter typeahead results */
  suggest?: boolean;
  /** Pin one project (by slug) to the top; with limit 1, fetches that project's listing row */
  slug?: string;
}

export const DEFAULT_PAGE_SIZE = 20;

/**
 * The API's `city` filter matches the city NAME, case-insensitively — not the slug: "Greater Noida"
 * → 113, "greater-noida" → 0 (verified 12 Oct 2026; the website sends city.cityName). Single-word
 * cities only looked fine because their slug is the lowercase name.
 */
function apiCityValue(slug: string): string {
  const canonical = canonicalCitySlug(slug);
  return findCity(canonical)?.name ?? canonical;
}

export function toListingQuery(params: ProjectListingParams) {
  const status = params.status
    ? allStatuses().find((item) => item.key === params.status)?.apiName
    : undefined;
  return {
    page: params.page ?? 1,
    limit: params.limit ?? DEFAULT_PAGE_SIZE,
    tab: params.tab && params.tab !== 'all' ? params.tab : undefined,
    city: params.city ? apiCityValue(params.city) : undefined,
    budget: params.budget ? budgetApiValue(params.budget) : undefined,
    bhkType: params.bhkType,
    configType: params.configType,
    projectStatus: status,
    quick: params.quick,
    sort: params.sort && params.sort !== 'relevance' ? params.sort : undefined,
    q: params.q?.trim() || undefined,
    suggest: params.suggest ? 'true' : undefined,
    slug: params.slug,
  };
}

/** The app's only way to list projects. Never call `projects` (1.16 MB, unpaginated). */
export async function getProjectListing(
  params: ProjectListingParams,
  signal?: AbortSignal,
): Promise<ProjectListingPage> {
  const page = await api.get('projects/get-projects-in-parts', {
    schema: projectListingPageSchema,
    params: toListingQuery(params),
    signal,
  });
  // Already filtered server-side; kept as a guard so a backend change can't leak them.
  return { ...page, projects: page.projects.filter((project) => !isHiddenProject(project)) };
}

/**
 * The blog's "Latest Property": one residential project that changes every 10 days, as the
 * website's getWeeklyProject picks it from its full list. Here: the residential count, then the
 * one row at that position (two 1-row requests instead of the 1.16 MB `projects` list).
 */
export async function getLatestProperty(
  now: number,
  signal?: AbortSignal,
): Promise<ProjectSummary | null> {
  const first = await getProjectListing({ tab: 'residential', limit: 1, page: 1 }, signal);
  const index = latestPropertyIndex(first.total, now);
  if (index === null) return null;
  if (index === 0) return first.projects[0] ?? null;
  const page = await getProjectListing({ tab: 'residential', limit: 1, page: index + 1 }, signal);
  return page.projects[0] ?? null;
}

export async function getProjectDetail(slug: string, signal?: AbortSignal): Promise<ProjectDetail> {
  const path = `projects/get/${encodeURIComponent(slug)}`;
  if (isHiddenProjectSlug(slug)) throw notFound(path);

  const project = await orNotFound(path, () =>
    api.get(path, { schema: projectDetailSchema, signal }),
  );
  const hidden = isHiddenProject({
    slugURL: project.slugURL,
    builderSlug: project.builder?.slugURL,
    builderName: project.builder?.builderName,
  });
  if (hidden) throw notFound(path);
  return project;
}
