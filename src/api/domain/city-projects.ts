import type { ProjectSummary } from '../schemas/project';
import { legacySlugsFor } from './cities';
import type { ListingFilters } from './listing';

/**
 * City pages filter the city's own project list (from city/get/{slug}) on the device, as the
 * website's city page does (app/(home)/city/[cityname]/components/CityProjectsPanel.jsx). This is
 * only used for the locality filter: the listing API has no locality parameter, and its `q`
 * search is fuzzy ("Sector 15" also matches 150–153) and capped at 24 rows — checked
 * 12 Oct 2026, see api-inventory → Parity.
 *
 * TODO(backend): a `locality` parameter on get-projects-in-parts would remove this file.
 */

type ProjectLike = Pick<
  ProjectSummary,
  | 'projectLocality'
  | 'projectAddress'
  | 'projectConfiguration'
  | 'propertyTypeName'
  | 'projectStatusName'
  | 'projectPrice'
  | 'projectName'
  | 'builderName'
  | 'createdAt'
  | 'id'
>;

const titleCase = (value: string) =>
  value
    .split(/\s+/)
    .filter(Boolean)
    .map((word) =>
      /\d/.test(word) || word.length <= 2
        ? word.toUpperCase()
        : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase(),
    )
    .join(' ');

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function rawLocality(project: ProjectLike): string {
  const locality = (project.projectLocality ?? '').trim();
  if (locality) return locality;
  return (
    (project.projectAddress ?? '')
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)[0] ?? ''
  );
}

/** City names to strip from locality labels ("Sector 12 Greater Noida West" → "Sector 12 West"). */
function cityMentions(cityName: string, citySlug: string): string[] {
  const names = [cityName, ...legacySlugsFor(citySlug).map((slug) => slug.replace(/-/g, ' '))];
  return names.filter(Boolean).sort((a, b) => b.length - a.length);
}

/**
 * Localities arrive spelled several ways for the same place ("Sector-12", "Sector 12 Greater
 * Noida West"), so city mentions are removed, dashes become spaces, and a trailing direction is
 * dropped only when the plain locality also exists. Port of the website's makeLocalityResolver.
 */
export function makeLocalityResolver(
  cityName: string,
  citySlug: string,
  projects: readonly ProjectLike[],
): (project: ProjectLike) => string {
  const mentions = cityMentions(cityName, citySlug);
  const clean = (project: ProjectLike) => {
    const raw = rawLocality(project).replace(/[-–—]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!raw) return '';
    let withoutCity = raw;
    for (const mention of mentions) {
      withoutCity = withoutCity.replace(new RegExp(`\\b${escapeRegExp(mention)}\\b`, 'gi'), ' ');
    }
    withoutCity = withoutCity
      .replace(/\bnoida\s+extn?\b/gi, ' ')
      .replace(/\bgr(?:eater)?\.?\s*noida\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return titleCase(withoutCity.replace(/[,\s]+$/g, '').trim() || raw);
  };

  const known = new Set(projects.map(clean).filter(Boolean));
  const merged = new Map<string, string>();
  for (const value of known) {
    const withoutDirection = value.replace(/\s+(West|East|North|South|Central)$/i, '');
    merged.set(
      value,
      withoutDirection !== value && known.has(withoutDirection) ? withoutDirection : value,
    );
  }
  return (project) => {
    const value = clean(project);
    return merged.get(value) ?? value;
  };
}

export interface LocalityOption {
  name: string;
  count: number;
}

/** Localities with at least one project, most projects first (website order). */
export function localityOptions(
  projects: readonly ProjectLike[],
  localityOf: (project: ProjectLike) => string,
): LocalityOption[] {
  const counts = new Map<string, number>();
  for (const project of projects) {
    const name = localityOf(project);
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

// ---------- Filters applied on the device (locality mode only) ----------

const normalizeConfig = (value: string) =>
  value.toLowerCase().replace(/%20/g, ' ').replace(/-/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * Unit types in a free-text configuration ("2 BHK, 3 BHK-1650 sq.ft", "Shops & SCO Plots").
 * Port of the website's extractTypesFromProjectConfiguration (lib/listingFloorValidation.js).
 */
export function configurationTypes(configuration: string | null | undefined): string[] {
  const types = new Set<string>();
  for (const part of (configuration ?? '').split(',')) {
    const cleaned = part.replace(/\s*-\s*\d+\s*(?:sq\.?\s*ft|sq\.?ft)\s*/gi, '').trim();
    if (!cleaned || /^sco$/i.test(cleaned)) continue;
    if (/\bsco\s*plots?\b/i.test(cleaned)) types.add('sco plots');

    let foundBhk = false;
    for (const match of cleaned.matchAll(/(\d+)\s*(?:\/|&|and|-)?\s*(\d+)?\s*BHK/gi)) {
      foundBhk = true;
      if (match[1]) types.add(`${match[1]} bhk`);
      if (match[2]) types.add(`${match[2]} bhk`);
    }
    let foundVilla = false;
    for (const match of cleaned.matchAll(/(\d+)\s*br\s*villa/gi)) {
      foundVilla = true;
      if (match[1]) types.add(`${match[1]} br villa`);
    }
    if (foundBhk || foundVilla) continue;

    const sqFt = /^(\d+)\s*sq\.?\s*ft$/i.exec(cleaned);
    if (sqFt?.[1]) {
      types.add(`${sqFt[1]} sq ft`);
      continue;
    }
    const norm = normalizeConfig(cleaned);
    if (/\bshops?\b/i.test(cleaned) && /\bsco\s*plots?\b/i.test(cleaned)) {
      types.add('shop');
      if (/\boffices?\b/i.test(cleaned)) types.add('office');
      continue;
    }
    if (norm === 'offices and shop' || norm === 'office and shop') {
      types.add('office');
      types.add('shop');
      continue;
    }
    types.add(norm);
  }
  return [...types];
}

/** Commercial filter keys → configuration types that count as a match. */
const COMMERCIAL_TYPES: Record<NonNullable<ListingFilters['config']>, string[]> = {
  office: ['office', 'offices'],
  shops: ['shop', 'shops'],
  showroom: ['showroom', 'showrooms'],
  'food-court': ['food court', 'food courts'],
  kiosk: ['kiosk', 'kiosks'],
  restaurant: ['restaurant', 'restaurants'],
  'sco-plots': ['sco plots', 'sco plot'],
};

/** "1 rk studio apartment" matches "1 rk" (website configTypeMatchesWanted). */
const typeMatches = (type: string, wanted: string) =>
  type === wanted || type.startsWith(`${wanted} `);

function matchesBhk(project: ProjectLike, bhk: NonNullable<ListingFilters['bhk']>): boolean {
  const types = configurationTypes(project.projectConfiguration);
  switch (bhk) {
    case 'villa':
      return /\bvilla\b/i.test(project.projectConfiguration ?? '');
    case 'plots':
      return types.some((type) => typeMatches(type, 'plot') || typeMatches(type, 'plots'));
    case '1-rk':
      return types.some((type) => typeMatches(type, '1 rk'));
    case '5-plus-bhk':
      return types.some((type) => {
        const n = /^(\d+) bhk$/.exec(type)?.[1];
        return n !== undefined && Number(n) >= 5;
      });
    default:
      return types.includes(bhk.replace('-', ' '));
  }
}

/**
 * Status quick filters, matched the way the website labels statuses
 * (lib/projectCardHelpers.js formatListingStatusLabel).
 */
function matchesStatus(project: ProjectLike, status: NonNullable<ListingFilters['status']>) {
  const name = (project.projectStatusName ?? '').toLowerCase();
  switch (status) {
    case 'new':
      return name.includes('new launch');
    case 'under-construction':
      return name.includes('under construction');
    case 'ready':
      return name.includes('ready') || name.includes('completed');
    case 'ultra-luxury':
      return name.includes('ultra luxury');
  }
}

/**
 * Price in crores, as the website reads it for budget filters (projectFilterUtils.js
 * parsePriceToCrore): a bare number is crores, "Lakh/L" divides by 100, rupee amounts by 1 Cr.
 */
export function priceInCrores(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const text = String(raw).replace(/,/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const match = /-?(?:\d+\.?\d*|\.\d+)/.exec(text);
  if (!match) return null;
  const value = Number(match[0]);
  if (!Number.isFinite(value)) return null;
  if (text.includes('lakh') || text.includes('lac') || /\d\s*l(?:s)?(?:$|[^\w])/.test(text)) {
    return value / 100;
  }
  if (text.includes('crore') || /\bcr\b/.test(text)) return value;
  if (value >= 100_000) return value / 10_000_000;
  return value;
}

const BUDGET_TESTS: Record<NonNullable<ListingFilters['budget']>, (crores: number) => boolean> = {
  'under-50l': (cr) => cr <= 0.5,
  'up-to-1cr': (cr) => cr <= 1,
  '1-3cr': (cr) => cr >= 1 && cr < 3,
  '3-5cr': (cr) => cr >= 3 && cr < 5,
  'above-5cr': (cr) => cr >= 5,
};

export function matchesFilters(project: ProjectLike, filters: ListingFilters): boolean {
  const type = (project.propertyTypeName ?? '').toLowerCase();
  if (filters.tab === 'residential' && !type.includes('residential')) return false;
  if (filters.tab === 'commercial' && !type.includes('commercial')) return false;
  if (filters.bhk && !matchesBhk(project, filters.bhk)) return false;
  if (filters.config) {
    const wanted = COMMERCIAL_TYPES[filters.config];
    const types = configurationTypes(project.projectConfiguration);
    if (!types.some((t) => wanted.some((w) => typeMatches(t, w)))) return false;
  }
  if (filters.status && !matchesStatus(project, filters.status)) return false;
  if (filters.budget) {
    const crores = priceInCrores(project.projectPrice);
    if (crores === null || !BUDGET_TESTS[filters.budget](crores)) return false;
  }
  if (filters.q) {
    const haystack = [
      project.projectName,
      project.builderName,
      project.projectAddress,
      project.projectLocality,
      project.projectConfiguration,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    if (!haystack.includes(filters.q.trim().toLowerCase())) return false;
  }
  return true;
}

/** Status counts for the quick filter chips, like the API's quickFilterCounts. */
export function statusCounts(projects: readonly ProjectLike[]): Record<string, number> {
  const keys = ['new', 'under-construction', 'ready', 'ultra-luxury'] as const;
  return Object.fromEntries(
    keys.map((key) => [key, projects.filter((p) => matchesStatus(p, key)).length]),
  );
}

/** Sort on the device; "relevance" keeps the API's order. Unpriced projects go last. */
export function sortProjects<T extends ProjectLike>(
  projects: readonly T[],
  sort: ListingFilters['sort'],
): T[] {
  const list = [...projects];
  if (sort === 'price-low' || sort === 'price-high') {
    const direction = sort === 'price-low' ? 1 : -1;
    return list.sort((a, b) => {
      const pa = priceInCrores(a.projectPrice);
      const pb = priceInCrores(b.projectPrice);
      if (pa === null) return pb === null ? 0 : 1;
      if (pb === null) return -1;
      return (pa - pb) * direction;
    });
  }
  if (sort === 'newest') {
    return list.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '') || b.id - a.id);
  }
  return list;
}
