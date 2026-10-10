import { STATIC_CITIES, type StaticCity } from './static-cities';

/**
 * Legacy city slugs and the canonical slug they redirect to.
 * Mirrors the website's app/_global_components/cityAliasUtils.js (CITY_SLUG_ALIASES).
 *
 * Verified 2026-10-10 against get-projects-in-parts:
 *   - city=gurgaon and city=gurugram both return 369, so the API merges these itself.
 *   - city=delhi returns 0 and city=dwarka returns 1, so the API does NOT merge Delhi.
 * Goa / North Goa / South Goa and Noida Extension / Greater Noida are separate cities
 * on the website and stay separate here.
 *
 * TODO(backend #18): merge aliases server-side (city=delhi should include dwarka).
 */
export const CITY_SLUG_ALIASES: Readonly<Record<string, string>> = {
  gurgaon: 'gurugram',
  dwarka: 'delhi',
};

/** Canonical slug for a city slug from a URL, deep link or API row. */
export function canonicalCitySlug(slug: string): string {
  const clean = slug.toLowerCase().trim();
  return CITY_SLUG_ALIASES[clean] ?? clean;
}

/** Legacy slugs whose projects belong on the canonical city's page. */
export function legacySlugsFor(canonicalSlug: string): string[] {
  return Object.entries(CITY_SLUG_ALIASES)
    .filter(([, target]) => target === canonicalSlug)
    .map(([legacy]) => legacy);
}

export function findCity(slug: string): StaticCity | undefined {
  const canonical = canonicalCitySlug(slug);
  return STATIC_CITIES.find((city) => city.slug === canonical);
}
