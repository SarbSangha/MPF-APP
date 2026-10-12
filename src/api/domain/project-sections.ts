import type { ProjectDetail, ProjectSummary } from '../schemas/project';
import { priceInCrores } from './city-projects';

/**
 * Project detail part 2 rules from the website's project page ((projects)/[slug]/page.js and
 * propertypageV3.js) and lib/utils.js. GET only: similar and price-range projects come from the
 * city's own list (city/get) instead of the website's full project list.
 */

/**
 * "Why consider this project": the first sentences (10–160 characters) of the Overview text
 * (website extractBullets). The website falls back to four generic claims when there are none;
 * the app shows nothing instead of unverifiable claims.
 */
export function whyBullets(html: string | null | undefined, max = 4): string[] {
  if (!html) return [];
  const text = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return [];
  const sentences: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    if (/[.!?]/.test(text[i]!) && text[i + 1] === ' ') {
      sentences.push(text.slice(start, i + 1).trim());
      start = i + 2;
    }
  }
  sentences.push(text.slice(start).trim());
  return sentences.filter((s) => s.length > 10 && s.length < 160).slice(0, max);
}

/** "2" → "2 Km", "8.9 Km" unchanged (website formatDistanceKm). */
export function formatDistanceKm(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const text = String(value).trim();
  if (!text) return '';
  return /km/i.test(text) ? text : `${text} Km`;
}

/**
 * Icon file for a nearby place from the nearby-benefit catalog: the first catalog name that
 * equals, contains or is contained in the place name ("GD Goenka International School" →
 * "School"). Website findNearbyIcon.
 */
export function nearbyIconFile(
  name: string | null | undefined,
  catalog: readonly { benefitName: string; benefitIcon?: string | null }[],
): string | null {
  const n = (name ?? '').trim().toLowerCase();
  if (!n) return null;
  const match = catalog.find((item) => {
    const bn = item.benefitName.trim().toLowerCase();
    return Boolean(bn) && (bn === n || bn.includes(n) || n.includes(bn));
  });
  return match?.benefitIcon ?? null;
}

/** Address facts as the website shows them ("On Request" when missing). */
export function locationFacts(project: Pick<ProjectDetail, 'projectLocality' | 'city' | 'state'>) {
  return {
    address: project.projectLocality?.trim() || null,
    city: project.city?.trim() || null,
    state: project.state?.trim() || null,
    country: 'India',
  };
}

/**
 * "Open in Maps": a maps search for the project name and address, like the website's
 * "View On Map" (Google Maps search URL). iOS opens Apple Maps. No coordinates exist yet
 * (backend #12); when they do, switch to a pin (geo:lat,lng / maps.apple.com?ll=).
 */
export function mapsSearchUrl(
  project: Pick<ProjectDetail, 'projectName' | 'projectLocality' | 'city' | 'state'>,
  platform: 'ios' | 'android' | string,
): string | null {
  const query = [project.projectName, project.projectLocality, project.city, project.state, 'India']
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(', ');
  if (!query) return null;
  const q = encodeURIComponent(query);
  return platform === 'ios'
    ? `https://maps.apple.com/?q=${q}`
    : `https://www.google.com/maps/search/?api=1&query=${q}`;
}

type DetailRef = Pick<ProjectDetail, 'id' | 'city' | 'propertyTypeName' | 'projectPrice'>;

export const SIMILAR_MAX = 12;
export const SIMILAR_SHOWN = 5;
export const PRICE_RANGE_TOLERANCE = 0.25;
export const PRICE_RANGE_MAX = 12;

/**
 * Similar projects (website page.js): same city name (exact) and same property type, other
 * projects, first 12 in list order; the website shows 5. Projects without a city get none (the
 * website's exact match would pair them with every project that has no city).
 */
export function similarProjects(
  pool: readonly ProjectSummary[],
  project: DetailRef,
): ProjectSummary[] {
  if (!project.city?.trim()) return [];
  return pool
    .filter(
      (item) =>
        item.cityName === project.city &&
        item.propertyTypeName === project.propertyTypeName &&
        item.id !== project.id,
    )
    .slice(0, SIMILAR_MAX);
}

const norm = (value: string | null | undefined) =>
  (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * Projects in your price range (website getProjectsInPriceRange): same city, price within ±25%
 * of this project's, closest price first, up to 12.
 */
export function priceRangeProjects(
  pool: readonly ProjectSummary[],
  project: DetailRef,
): ProjectSummary[] {
  const reference = priceInCrores(project.projectPrice);
  const city = norm(project.city);
  if (reference === null || reference <= 0 || !city) return [];
  const min = reference * (1 - PRICE_RANGE_TOLERANCE);
  const max = reference * (1 + PRICE_RANGE_TOLERANCE);
  return pool
    .filter((item) => item.id !== project.id && norm(item.cityName) === city)
    .map((item) => ({ item, price: priceInCrores(item.projectPrice) }))
    .filter(
      (entry): entry is { item: ProjectSummary; price: number } =>
        entry.price !== null && entry.price >= min && entry.price <= max,
    )
    .sort((a, b) => Math.abs(a.price - reference) - Math.abs(b.price - reference))
    .slice(0, PRICE_RANGE_MAX)
    .map((entry) => entry.item);
}
