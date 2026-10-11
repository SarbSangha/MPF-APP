/**
 * @jest-environment node
 */
/// <reference types="node" />
/**
 * Website ↔ app parity for city × type SEO pages (/flats-in-noida, /3-bhk-in-noida, …).
 * GET only, live API, run by hand with `npm run parity` (not in CI).
 *
 * The website builds these pages in the browser: it filters its full project list by city name
 * and the page's rule (lib/listingFloorValidation.js, projectMatchesListingHubCategory,
 * projectMatchesCompoundCategory). The app asks the listing API with the preset from
 * domain/seo-listing.ts. This prints, per page, both counts and which projects only one side
 * shows, so every difference can be explained in docs/api-inventory.md → Parity.
 */
import { get as httpsGet } from 'node:https';

import { configurationTypes } from '../domain/city-projects';
import { findCity } from '../domain/cities';
import { isHiddenProject } from '../domain/hidden';
import { filtersFromParams, toListingParams } from '../domain/listing';
import { parseSeoListingSlug } from '../domain/seo-listing';
import { toListingQuery } from '../endpoints/projects';
import { createHttpClient } from '../http';
import { projectListingPageSchema } from '../schemas/project';

const API = 'https://apis.mypropertyfact.in/api/v1/';

function nodeFetch(url: string): Promise<Response> {
  return new Promise((resolve, reject) => {
    httpsGet(
      url,
      { headers: { Accept: 'application/json' } },
      (res: import('node:http').IncomingMessage) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => (body += chunk));
        res.on('end', () =>
          resolve({
            ok: (res.statusCode ?? 0) >= 200 && (res.statusCode ?? 0) < 300,
            status: res.statusCode ?? 0,
            text: async () => body,
            json: async () => JSON.parse(body) as unknown,
          } as Response),
        );
      },
    ).on('error', reject);
  });
}

const appClient = createHttpClient({ baseUrl: API, fetchImpl: nodeFetch as typeof fetch });

interface Row {
  id: number;
  projectName: string;
  cityName: string | null;
  citySlug: string | null;
  propertyTypeName: string | null;
  projectStatusName: string | null;
  projectConfiguration: string | null;
  builderSlug?: string | null;
  slugURL: string;
}

const norm = (value: string | null | undefined) => (value ?? '').toLowerCase().trim();
const NAME_EQUIVALENTS: Record<string, string[]> = {
  gurugram: ['gurugram', 'gurgaon'],
  delhi: ['delhi', 'dwarka'],
};

/** Website cityNameMatchesFilter (simplified: name, equivalents, slug). */
function inCity(row: Row, citySlug: string): boolean {
  const names = NAME_EQUIVALENTS[citySlug] ?? [norm(findCity(citySlug)?.name)];
  return names.includes(norm(row.cityName)) || norm(row.citySlug) === citySlug;
}

const typeMatches = (type: string, wanted: string) =>
  type === wanted || type.startsWith(`${wanted} `);
const types = (row: Row) => configurationTypes(row.projectConfiguration);
const COMMERCIAL_TYPES = [
  'office',
  'offices',
  'shop',
  'shops',
  'kiosk',
  'kiosks',
  'food court',
  'food courts',
  'restaurant',
  'restaurants',
  'showroom',
  'showrooms',
  'plot',
  'plots',
  'sco plots',
  'sco plot',
];
const FLOOR_TYPES: Record<string, string[]> = {
  shops: ['shops', 'shop'],
  office: ['office', 'offices'],
  plot: ['plot', 'plots'],
  restaurant: ['restaurant', 'restaurants'],
  showroom: ['showroom', 'showrooms'],
  'sco-plots': ['sco plots', 'sco plot'],
  kiosk: ['kiosk'],
  'food-court': ['food court'],
  '1-rk-studio': ['1 rk studio'],
};

/** Website rule for a page (hub category, floor slug, compound category + BHK). */
function websiteMatches(row: Row, slug: string): boolean {
  const [prefix = ''] = slug.split('-in-');
  const type = norm(row.propertyTypeName);
  const status = norm(row.projectStatusName);
  switch (prefix) {
    case 'flats':
    case 'apartments':
      return type === 'residential';
    case 'new-projects':
      return status === 'new launched';
    case 'commercial-property':
      return type === 'commercial' || types(row).some((t) => COMMERCIAL_TYPES.includes(t));
    case 'offices-and-shop':
      return (
        types(row).some((t) => ['office', 'offices', 'shop', 'shops'].includes(t)) ||
        (type === 'commercial' && types(row).some((t) => COMMERCIAL_TYPES.includes(t)))
      );
  }
  const compound = /^(\d+)-bhk-(new-projects|apartments|flats|commercial|offices-and-shop)$/.exec(
    prefix,
  );
  if (compound) {
    const [, n, category] = compound;
    const categoryOk =
      category === 'new-projects'
        ? status === 'new launched'
        : category === 'apartments' || category === 'flats'
          ? type === 'residential'
          : type === 'commercial';
    return categoryOk && types(row).includes(`${n} bhk`);
  }
  const bhk = /^(\d+)-bhk$/.exec(prefix)?.[1];
  if (bhk) return types(row).includes(`${bhk} bhk`);
  if (prefix === 'villa') return /\bvilla\b/i.test(row.projectConfiguration ?? '');
  const wanted = FLOOR_TYPES[prefix] ?? [];
  return types(row).some((t) => wanted.some((w) => typeMatches(t, w)));
}

async function appAll(slug: string): Promise<Map<number, string>> {
  const page = parseSeoListingSlug(slug)!;
  const params = toListingParams(filtersFromParams({}, { ...page.preset, city: page.city }));
  const out = new Map<number, string>();
  for (let p = 1; p < 60; p += 1) {
    const res = await appClient.get('projects/get-projects-in-parts', {
      schema: projectListingPageSchema,
      params: toListingQuery({ ...params, page: p, limit: 24 }),
    });
    res.projects.forEach((row) => out.set(row.id, row.projectName));
    if (p >= res.totalPages) break;
  }
  return out;
}

/** Every pattern, in the cities with the most projects. */
const PAGES = [
  'flats-in-noida',
  'apartments-in-gurugram',
  'new-projects-in-noida',
  'new-projects-in-gurugram',
  'commercial-property-in-noida',
  'commercial-property-in-gurugram',
  'offices-and-shop-in-noida',
  '2-bhk-in-noida',
  '3-bhk-in-gurugram',
  '4-bhk-in-noida',
  '1-rk-studio-in-noida',
  'plot-in-greater-noida',
  'villa-in-gurugram',
  'shops-in-gurugram',
  'office-in-noida',
  'sco-plots-in-gurugram',
  '3-bhk-new-projects-in-noida',
  '2-bhk-apartments-in-greater-noida',
];

describe('website ↔ app SEO listing parity (live, GET only)', () => {
  jest.setTimeout(600_000);
  let all: Row[] = [];

  beforeAll(async () => {
    const res = await nodeFetch(`${API}projects`);
    all = ((await res.json()) as Row[]).filter((row) => !isHiddenProject(row as never));
  });

  it.each(['3-bhk-flats-in-noida', '3-bhk-commercial-in-noida', '2-bhk-offices-and-shop-in-noida'])(
    '%s is 404 on the website and not found in the app',
    (slug) => {
      const [prefix = ''] = slug.split('-in-');
      const category = prefix.replace(/^\d+-bhk-/, '');
      const website = all.filter(
        (row) =>
          inCity(row, 'noida') &&
          norm(row.propertyTypeName) === 'commercial' &&
          types(row).includes(`${prefix.split('-')[0]} bhk`),
      ).length;
      // eslint-disable-next-line no-console -- report output
      console.log(
        `${slug.padEnd(36)} website ${category === 'flats' ? '404 (not a category)' : `404 unless > 0 commercial ${prefix.split('-')[0]} BHK: ${website}`} · app not found`,
      );
      expect(parseSeoListingSlug(slug)).toBeNull();
    },
  );

  it.each(PAGES)('%s', async (slug) => {
    const page = parseSeoListingSlug(slug);
    expect(page).not.toBeNull();
    const website = new Map(
      all
        .filter((row) => inCity(row, page!.city) && websiteMatches(row, slug))
        .map((row) => [row.id, row.projectName] as const),
    );
    const app = await appAll(slug);
    const onlyWebsite = [...website].filter(([id]) => !app.has(id)).map(([, name]) => name);
    const onlyApp = [...app].filter(([id]) => !website.has(id)).map(([, name]) => name);
    const sample = (names: string[]) =>
      names.length ? ` (${names.slice(0, 4).join(', ')}${names.length > 4 ? ', …' : ''})` : '';
    // eslint-disable-next-line no-console -- report output
    console.log(
      `${slug.padEnd(36)} app ${String(app.size).padStart(4)} · website ${String(website.size).padStart(4)}` +
        ` · only website ${onlyWebsite.length}${sample(onlyWebsite)}` +
        ` · only app ${onlyApp.length}${sample(onlyApp)}` +
        (page!.difference ? `\n    expected: ${page!.difference}` : ''),
    );
    expect(app.size + website.size).toBeGreaterThanOrEqual(0);
  });
});
