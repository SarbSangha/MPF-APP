import { canonicalCitySlug, findCity } from './cities';
import type { BhkKey, CommercialKey, ListingFilters } from './listing';

/**
 * City × type SEO pages (/flats-in-noida, /3-bhk-in-noida, /3-bhk-new-projects-in-noida, …) →
 * listing presets. One table for every pattern the website serves, from
 * lib/listingProjectsViewConfig.js, lib/listingFloorValidation.js and
 * app/_global_components/masterFunction.jsx (parseCompoundFloorListingSlug, CITY_HUB_PREFIXES).
 *
 * The website builds these pages by filtering its full project list in the browser; the app
 * uses the listing API with the preset below. Where the two can differ, `difference` says why
 * (shown in docs/api-inventory.md → Parity, measured by `npm run parity`).
 */

export type SeoPageKind = 'hub' | 'floor' | 'compound';

export interface SeoListingPage {
  kind: SeoPageKind;
  /** Canonical slug (aliases and plural forms resolved), e.g. "shops-in-gurugram" */
  slug: string;
  /** Canonical city slug */
  city: string;
  cityName: string;
  /** "Flats in Noida", "3 BHK New Projects in Noida" */
  title: string;
  /** Applied on top of the locked city */
  preset: Partial<ListingFilters>;
  /** Why the app's results may differ from the website's (see the inventory) */
  difference?: string;
}

interface Hub {
  label: string;
  preset: Partial<ListingFilters>;
  difference?: string;
}

/** `{hub}-in-{city}` (website LISTING_HUBS / projectMatchesListingHubCategory). */
export const SEO_HUBS: Readonly<Record<string, Hub>> = {
  'new-projects': { label: 'New Projects', preset: { status: 'new' } },
  apartments: { label: 'Apartments', preset: { tab: 'residential' } },
  flats: { label: 'Flats', preset: { tab: 'residential' } },
  'commercial-property': {
    label: 'Commercial Property',
    preset: { tab: 'commercial' },
    difference:
      'Website also counts projects typed Residential whose configuration lists offices, shops, kiosks, plots…',
  },
  'offices-and-shop': {
    label: 'Offices and Shop',
    preset: { tab: 'commercial' },
    difference:
      'Website keeps only office/shop configurations (and any project with them); the API has one configuration value, so the app shows all commercial',
  },
};

/** `{n}-bhk-{category}-in-{city}` categories (website LISTING_URL_CATEGORY_SEGMENTS) + "flats". */
const COMPOUND_CATEGORIES: Readonly<
  Record<string, { label: string; preset: Partial<ListingFilters>; difference?: string }>
> = {
  'new-projects': { label: 'New Projects', preset: { status: 'new' } },
  apartments: { label: 'Apartments', preset: {} },
  commercial: {
    label: 'Commercial',
    preset: { tab: 'commercial' },
    difference:
      'Website serves this only when a commercial project lists {n} BHK (none today, so 404 there); the app shows all commercial projects',
  },
  'offices-and-shop': {
    label: 'Offices and Shop',
    preset: { tab: 'commercial' },
    difference:
      'Website serves this only when a commercial project lists {n} BHK (none today, so 404 there); the app shows all commercial projects',
  },
  flats: {
    label: 'Flats',
    preset: {},
    difference: 'Not a website page (404 there); served as {n} BHK apartments',
  },
};

/** Plural/alias floor segments → canonical (website CANONICAL_FLOOR_URL_SLUG). */
const CANONICAL_FLOOR: Readonly<Record<string, string>> = {
  shop: 'shops',
  offices: 'office',
  plots: 'plot',
  villas: 'villa',
  restaurants: 'restaurant',
  showrooms: 'showroom',
};

const COMMERCIAL_FLOORS: Readonly<Record<string, { key: CommercialKey; label: string }>> = {
  shops: { key: 'shops', label: 'Shops' },
  office: { key: 'office', label: 'Office' },
  kiosk: { key: 'kiosk', label: 'Kiosk' },
  'food-court': { key: 'food-court', label: 'Food Court' },
  restaurant: { key: 'restaurant', label: 'Restaurant' },
  showroom: { key: 'showroom', label: 'Showroom' },
  'sco-plots': { key: 'sco-plots', label: 'SCO Plots' },
};

const LISTED_BHK = new Set<string>(['1-bhk', '2-bhk', '3-bhk', '4-bhk', '5-bhk']);

interface Floor {
  slug: string;
  label: string;
  preset: Partial<ListingFilters>;
  difference?: string;
}

/** "3BHK" → "3-bhk"; lower case; %20 → "-" (website normalizeFloorSlugSegment). */
function normalizeSegment(segment: string): string {
  const s = segment.trim().toLowerCase().replace(/%20/g, '-').replace(/\s+/g, '-');
  return /^\d+bhk$/.test(s) ? s.replace(/^(\d+)(bhk)$/, '$1-$2') : s;
}

/** `{floor}` → listing filter (website floorSlugToFilter + activeTabForListing). */
function parseFloor(raw: string): Floor | null {
  const normalized = normalizeSegment(raw);
  const slug = CANONICAL_FLOOR[normalized] ?? normalized;

  const bhk = /^(\d+)-bhk$/.exec(slug)?.[1];
  if (bhk) {
    if (LISTED_BHK.has(slug)) return { slug, label: `${bhk} BHK`, preset: { bhk: slug as BhkKey } };
    if (Number(bhk) >= 6) {
      return {
        slug,
        label: `${bhk} BHK`,
        preset: { bhk: '5-plus-bhk' },
        difference: 'The app filter has 5+ BHK, not each size above 5',
      };
    }
    return null;
  }
  const rk = /^(\d+)-rk-studio$/.exec(slug)?.[1];
  if (rk) {
    return rk === '1' ? { slug, label: '1 RK Studio', preset: { bhk: '1-rk' } } : null;
  }
  if (slug === 'plot') return { slug, label: 'Plot', preset: { bhk: 'plots' } };
  if (slug === 'villa') return { slug, label: 'Villa', preset: { bhk: 'villa' } };
  const villa = /^(\d+)-br-villa$/.exec(slug)?.[1];
  if (villa) {
    return {
      slug,
      label: `${villa} BR Villa`,
      preset: { bhk: 'villa' },
      difference: 'Website keeps only that villa size; the API filter is Villa',
    };
  }
  const commercial = COMMERCIAL_FLOORS[slug];
  if (commercial) return { slug, label: commercial.label, preset: { config: commercial.key } };
  // "{n}-sq.ft" and other free-text configurations have no API filter
  return null;
}

function splitCity(slug: string): { prefix: string; city: string } | null {
  const segments = slug.toLowerCase().trim().split('-in-');
  if (segments.length < 2) return null;
  const prefix = segments[0] ?? '';
  const city = canonicalCitySlug(segments.slice(1).join('-in-').replace(/%20/g, '-'));
  if (!prefix || !findCity(city)) return null;
  return { prefix, city };
}

/** Website slug → SEO page, or null when it isn't one (then it's a project slug). */
export function parseSeoListingSlug(input: string): SeoListingPage | null {
  const parts = splitCity(input);
  if (!parts) return null;
  const { prefix, city } = parts;
  const cityName = findCity(city)!.name;

  const hub = SEO_HUBS[prefix];
  if (hub) {
    return {
      kind: 'hub',
      slug: `${prefix}-in-${city}`,
      city,
      cityName,
      title: `${hub.label} in ${cityName}`,
      preset: hub.preset,
      difference: hub.difference,
    };
  }

  for (const [category, config] of Object.entries(COMPOUND_CATEGORIES)) {
    const suffix = `-${category}`;
    if (!prefix.endsWith(suffix)) continue;
    const floorSlug = normalizeSegment(prefix.slice(0, -suffix.length));
    // Compound pages exist for BHK only (website parseCompoundFloorListingSlug)
    if (!/^\d+-bhk$/.test(floorSlug)) return null;
    const floor = parseFloor(floorSlug);
    if (!floor) return null;
    return {
      kind: 'compound',
      slug: `${floor.slug}-${category}-in-${city}`,
      city,
      cityName,
      title: `${floor.label} ${config.label} in ${cityName}`,
      // The category wins over the BHK for commercial pages (website clears bhkType there)
      preset:
        config.preset.tab === 'commercial' ? config.preset : { ...floor.preset, ...config.preset },
      difference: config.difference ?? floor.difference,
    };
  }

  const floor = parseFloor(prefix);
  if (!floor) return null;
  return {
    kind: 'floor',
    slug: `${floor.slug}-in-${city}`,
    city,
    cityName,
    title: `${floor.label} in ${cityName}`,
    preset: floor.preset,
    difference: floor.difference,
  };
}
