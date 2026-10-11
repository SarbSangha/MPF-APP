import type {
  ListingSort,
  ListingTab,
  ProjectListingParams,
  QuickFilter,
} from '../endpoints/projects';
import { BUDGETS, type BudgetKey } from './budget';
import { canonicalCitySlug, findCity } from './cities';

/**
 * The projects-listing filter model, matching the website's /projects page
 * (app/(home)/projects/ProjectsRedesigned.jsx). One value per group: the API uses only the
 * first value of a filter (verified 12 Oct 2026, backend item #21).
 */

/** Residential configurations. `apiValue` is what `bhkType` expects. */
export const BHK_OPTIONS = [
  { key: '1-rk', label: '1 RK', apiValue: '1 RK' },
  { key: '1-bhk', label: '1 BHK', apiValue: '1 BHK' },
  { key: '2-bhk', label: '2 BHK', apiValue: '2 BHK' },
  { key: '3-bhk', label: '3 BHK', apiValue: '3 BHK' },
  { key: '4-bhk', label: '4 BHK', apiValue: '4 BHK' },
  { key: '5-bhk', label: '5 BHK', apiValue: '5 BHK' },
  { key: '5-plus-bhk', label: '5+ BHK', apiValue: '5+ BHK' },
  { key: 'villa', label: 'Villa', apiValue: 'Villa' },
  { key: 'plots', label: 'Plots / Land', apiValue: 'Plots' },
] as const;
export type BhkKey = (typeof BHK_OPTIONS)[number]['key'];

/** Commercial unit types. `apiValue` is what `configType` expects (website keys). */
export const COMMERCIAL_OPTIONS = [
  { key: 'office', label: 'Office' },
  { key: 'shops', label: 'Shops' },
  { key: 'showroom', label: 'Showroom' },
  { key: 'food-court', label: 'Food Court' },
  { key: 'kiosk', label: 'Kiosk' },
  { key: 'restaurant', label: 'Restaurant' },
  { key: 'sco-plots', label: 'SCO Plots' },
] as const;
export type CommercialKey = (typeof COMMERCIAL_OPTIONS)[number]['key'];

/** Status filter = the website's quick filters (same results as projectStatus, and they have counts). */
export const STATUS_OPTIONS = [
  { key: 'new', label: 'New Launch' },
  { key: 'under-construction', label: 'Under Construction' },
  { key: 'ready', label: 'Ready to Move' },
  { key: 'ultra-luxury', label: 'Ultra Luxury' },
] as const satisfies readonly { key: QuickFilter; label: string }[];
export type StatusKey = (typeof STATUS_OPTIONS)[number]['key'];

export const TAB_OPTIONS = [
  { key: 'all', label: 'All' },
  { key: 'residential', label: 'Residential' },
  { key: 'commercial', label: 'Commercial' },
] as const satisfies readonly { key: ListingTab; label: string }[];

/** The website's four sort orders. */
export const SORT_OPTIONS = [
  { key: 'relevance', label: 'Relevance' },
  { key: 'price-low', label: 'Price: low to high' },
  { key: 'price-high', label: 'Price: high to low' },
  { key: 'newest', label: 'Newest first' },
] as const satisfies readonly { key: ListingSort; label: string }[];

export interface ListingFilters {
  tab: ListingTab;
  sort: ListingSort;
  city?: string;
  budget?: BudgetKey;
  bhk?: BhkKey;
  config?: CommercialKey;
  status?: StatusKey;
  q?: string;
  /** City pages only: filtered on the device (domain/city-projects.ts) */
  locality?: string;
}

/**
 * Filters a page fixes (the city on city and SEO pages): kept out of the URL, the chips, the
 * active-filter count and the filters sheet, and never cleared.
 */
export type LockableKey = 'city';

export const DEFAULT_FILTERS: ListingFilters = { tab: 'all', sort: 'relevance' };

/** Presets for /projects/[category] and the Home quick links. */
export const CATEGORY_PRESETS: Record<string, Partial<ListingFilters>> = {
  all: {},
  residential: { tab: 'residential' },
  commercial: { tab: 'commercial' },
  'new-launches': { status: 'new' },
  plots: { tab: 'residential', bhk: 'plots' },
};

type FilterKey = Exclude<keyof ListingFilters, 'tab' | 'sort'>;

/**
 * Applies one change and keeps the filters consistent, as the website does: a BHK implies
 * Residential, a commercial type implies Commercial, and switching tab drops the other side's
 * configuration. City, budget, status, sort and search are independent.
 */
export function updateFilters<K extends keyof ListingFilters>(
  filters: ListingFilters,
  key: K,
  value: ListingFilters[K] | undefined,
): ListingFilters {
  const next: ListingFilters = { ...filters, [key]: value };
  if (value === undefined && key !== 'tab' && key !== 'sort') delete next[key as FilterKey];

  if (key === 'bhk' && value) {
    next.tab = 'residential';
    delete next.config;
  }
  if (key === 'config' && value) {
    next.tab = 'commercial';
    delete next.bhk;
  }
  if (key === 'tab') {
    if (value === 'commercial') delete next.bhk;
    if (value === 'residential') delete next.config;
    if (value === undefined) next.tab = 'all';
  }
  if (key === 'sort' && value === undefined) next.sort = 'relevance';
  if (key === 'city' && typeof value === 'string') next.city = canonicalCitySlug(value);
  if (key === 'q' && typeof value === 'string' && !value.trim()) delete next.q;
  if (key === 'locality' && typeof value === 'string' && !value.trim()) delete next.locality;
  return next;
}

/** Filters → get-projects-in-parts parameters (page is added by the query). `locality` has no
 * API parameter (it's applied on the device). */
export function toListingParams(filters: ListingFilters): Omit<ProjectListingParams, 'page'> {
  return {
    tab: filters.tab,
    sort: filters.sort,
    city: filters.city,
    budget: filters.budget,
    bhkType: filters.bhk ? BHK_OPTIONS.find((o) => o.key === filters.bhk)?.apiValue : undefined,
    configType: filters.config,
    quick: filters.status,
    q: filters.q?.trim() || undefined,
  };
}

export function activeFilterCount(
  filters: ListingFilters,
  locked: readonly LockableKey[] = [],
): number {
  return (
    (['city', 'locality', 'budget', 'bhk', 'config', 'status'] as const).filter(
      (key) => filters[key] && !locked.includes(key as LockableKey),
    ).length + (filters.tab !== 'all' ? 1 : 0)
  );
}

export interface ActiveChip {
  key: keyof ListingFilters;
  label: string;
}

/** Removable chips above the list, in a stable order. */
export function activeChips(
  filters: ListingFilters,
  locked: readonly LockableKey[] = [],
): ActiveChip[] {
  const chips: ActiveChip[] = [];
  if (filters.q) chips.push({ key: 'q', label: `“${filters.q}”` });
  if (filters.city && !locked.includes('city'))
    chips.push({ key: 'city', label: findCity(filters.city)?.name ?? filters.city });
  if (filters.locality) chips.push({ key: 'locality', label: filters.locality });
  if (filters.tab !== 'all') {
    chips.push({ key: 'tab', label: TAB_OPTIONS.find((o) => o.key === filters.tab)?.label ?? '' });
  }
  if (filters.budget) {
    chips.push({
      key: 'budget',
      label: BUDGETS.find((o) => o.key === filters.budget)?.label ?? '',
    });
  }
  if (filters.bhk) {
    chips.push({ key: 'bhk', label: BHK_OPTIONS.find((o) => o.key === filters.bhk)?.label ?? '' });
  }
  if (filters.config) {
    chips.push({
      key: 'config',
      label: COMMERCIAL_OPTIONS.find((o) => o.key === filters.config)?.label ?? '',
    });
  }
  if (filters.status) {
    chips.push({
      key: 'status',
      label: STATUS_OPTIONS.find((o) => o.key === filters.status)?.label ?? '',
    });
  }
  return chips;
}

// ---------- Route params (shareable, deep-linkable URLs) ----------

export const ROUTE_KEYS = [
  'city',
  'locality',
  'budget',
  'bhk',
  'config',
  'status',
  'tab',
  'sort',
  'q',
] as const;
export type RouteParams = Partial<Record<(typeof ROUTE_KEYS)[number], string>>;

const pick = <T extends { key: string }>(options: readonly T[], value: string | undefined) =>
  options.find((option) => option.key === value)?.key as T['key'] | undefined;

/** URL params → filters. Unknown or invalid values are ignored, never trusted. */
export function filtersFromParams(
  params: RouteParams,
  preset: Partial<ListingFilters> = {},
  locked: readonly LockableKey[] = [],
): ListingFilters {
  let filters: ListingFilters = { ...DEFAULT_FILTERS, ...preset };
  const city =
    !locked.includes('city') && params.city && findCity(params.city)
      ? canonicalCitySlug(params.city)
      : undefined;
  const candidates: Partial<ListingFilters> = {
    tab: pick(TAB_OPTIONS, params.tab),
    sort: pick(SORT_OPTIONS, params.sort),
    budget: pick(BUDGETS, params.budget),
    bhk: pick(BHK_OPTIONS, params.bhk),
    config: pick(COMMERCIAL_OPTIONS, params.config),
    status: pick(STATUS_OPTIONS, params.status),
    city,
    q: params.q?.trim() || undefined,
    locality: params.locality?.trim().slice(0, 80) || undefined,
  };
  // Apply in an order that lets the compatibility rules settle (tab first, then configurations)
  for (const key of [
    'tab',
    'sort',
    'city',
    'locality',
    'budget',
    'status',
    'q',
    'bhk',
    'config',
  ] as const) {
    const value = candidates[key];
    if (value !== undefined) filters = updateFilters(filters, key, value as never);
  }
  return filters;
}

/** Filters → URL params, omitting defaults so URLs stay short. */
export function paramsFromFilters(
  filters: ListingFilters,
  locked: readonly LockableKey[] = [],
): RouteParams {
  const params: RouteParams = {};
  if (filters.city && !locked.includes('city')) params.city = filters.city;
  if (filters.locality) params.locality = filters.locality;
  if (filters.budget) params.budget = filters.budget;
  if (filters.bhk) params.bhk = filters.bhk;
  if (filters.config) params.config = filters.config;
  if (filters.status) params.status = filters.status;
  if (filters.tab !== 'all') params.tab = filters.tab;
  if (filters.sort !== 'relevance') params.sort = filters.sort;
  if (filters.q) params.q = filters.q;
  return params;
}
