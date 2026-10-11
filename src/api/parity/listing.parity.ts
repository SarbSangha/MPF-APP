/**
 * @jest-environment node
 */
/// <reference types="node" />
/**
 * Website ↔ app parity for the projects listing. GET only, live API, run by hand (not in CI):
 *
 *   npm run parity
 *
 * 1. For each filter combination, the website's request (its own labels and page size 10, as in
 *    my-property-fact/src/lib/fetchProjectListingPage.js) and the app's request (filter model →
 *    toListingParams, page size 20) must return the same total and the same first 20 projects in
 *    the same order.
 * 2. For every city in the app's city list, the API's `city=` count is compared with what the
 *    website's city pages show: the full project list filtered in the browser by city name, with
 *    the website's aliases (gurgaon ↔ gurugram, dwarka ↔ delhi) and hidden builders removed.
 *    Differences are printed for docs/api-inventory.md → "Parity".
 */
import { get as httpsGet } from 'node:https';

import { isHiddenProject } from '../domain/hidden';
import { DEFAULT_FILTERS, toListingParams, type ListingFilters } from '../domain/listing';
import { STATIC_CITIES } from '../domain/static-cities';
import { toListingQuery } from '../endpoints/projects';
import { createHttpClient } from '../http';
import { projectListingPageSchema } from '../schemas/project';

const API = 'https://apis.mypropertyfact.in/api/v1/';

/**
 * React Native's Jest setup replaces fetch with a stub, so this file uses a minimal GET-only fetch
 * on Node's https module. The app side still goes through the app's own HTTP client, request
 * mapping and Zod schema — only the transport differs.
 */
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

interface WebsiteFilters {
  tab?: string;
  city?: string;
  budget?: string;
  bhkType?: string;
  configType?: string;
  quick?: string;
  sort?: string;
  q?: string;
}

/** Mirror of the website's buildProjectListingParams (lib/fetchProjectListingPage.js). */
function websiteQuery(page: number, filters: WebsiteFilters) {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', '10');
  if (filters.tab && filters.tab !== 'all') params.set('tab', filters.tab);
  if (filters.city) params.set('city', filters.city);
  if (filters.budget) params.set('budget', filters.budget);
  if (filters.bhkType) params.set('bhkType', filters.bhkType);
  if (filters.configType) params.set('configType', filters.configType);
  if (filters.quick) params.set('quick', filters.quick);
  if (filters.sort && filters.sort !== 'relevance') params.set('sort', filters.sort);
  if (filters.q) params.set('q', filters.q);
  return params.toString();
}

async function websiteFirst20(filters: WebsiteFilters) {
  const pages = await Promise.all(
    [1, 2].map(async (page) => {
      const res = await nodeFetch(
        `${API}projects/get-projects-in-parts?${websiteQuery(page, filters)}`,
      );
      return (await res.json()) as { total: number; projects: { id: number }[] };
    }),
  );
  return { total: pages[0]!.total, ids: pages.flatMap((p) => p.projects.map((x) => x.id)) };
}

async function appListing(params: Parameters<typeof toListingQuery>[0]) {
  return appClient.get('projects/get-projects-in-parts', {
    schema: projectListingPageSchema,
    params: toListingQuery(params),
  });
}

async function appFirst20(filters: ListingFilters) {
  const page = await appListing({ ...toListingParams(filters), page: 1, limit: 20 });
  return { total: page.total, ids: page.projects.map((x) => x.id) };
}

/** Same user intent, expressed the website's way and the app's way. */
const CASES: { name: string; website: WebsiteFilters; app: Partial<ListingFilters> }[] = [
  { name: 'All projects', website: {}, app: {} },
  { name: 'Noida', website: { city: 'Noida' }, app: { city: 'noida' } },
  { name: 'Gurugram (via gurgaon link)', website: { city: 'Gurgaon' }, app: { city: 'gurgaon' } },
  {
    name: 'Noida + 3 BHK',
    website: { city: 'Noida', bhkType: '3 BHK', tab: 'residential' },
    app: { city: 'noida', bhk: '3-bhk', tab: 'residential' },
  },
  {
    name: 'Noida + 1–3 Cr + price low→high',
    website: { city: 'Noida', budget: '1-3 Cr*', sort: 'price-low' },
    app: { city: 'noida', budget: '1-3cr', sort: 'price-low' },
  },
  {
    name: 'Noida commercial shops',
    website: { city: 'Noida', tab: 'commercial', configType: 'shops' },
    app: { city: 'noida', tab: 'commercial', config: 'shops' },
  },
  {
    name: 'Gurugram new launches',
    website: { city: 'Gurugram', quick: 'new' },
    app: { city: 'gurugram', status: 'new' },
  },
  {
    name: 'Above 5 Cr, price high→low',
    website: { budget: 'Above 5 Cr*', sort: 'price-high' },
    app: { budget: 'above-5cr', sort: 'price-high' },
  },
  { name: 'Search “ace”', website: { q: 'ace' }, app: { q: 'ace' } },
  {
    name: 'Greater Noida 2 BHK ready, newest',
    website: {
      city: 'Greater Noida',
      bhkType: '2 BHK',
      tab: 'residential',
      quick: 'ready',
      sort: 'newest',
    },
    app: {
      city: 'greater-noida',
      bhk: '2-bhk',
      tab: 'residential',
      status: 'ready',
      sort: 'newest',
    },
  },
  {
    name: '5+ BHK',
    website: { bhkType: '5+ BHK', tab: 'residential' },
    app: { bhk: '5-plus-bhk', tab: 'residential' },
  },
  {
    name: 'Plots (preset)',
    website: { bhkType: 'Plots', tab: 'residential' },
    app: { bhk: 'plots', tab: 'residential' },
  },
];

// The website's city-page equivalents (cityAliasUtils.js → CITY_NAME_EQUIVALENTS)
const NAME_EQUIVALENTS: Record<string, string[]> = {
  gurugram: ['gurugram', 'gurgaon'],
  delhi: ['delhi', 'dwarka'],
};

describe('website ↔ app listing parity (live, GET only)', () => {
  jest.setTimeout(180_000);

  it.each(CASES)('$name: same total and first 20 projects in order', async ({ website, app }) => {
    const [web, ours] = await Promise.all([
      websiteFirst20(website),
      appFirst20({ ...DEFAULT_FILTERS, ...app }),
    ]);
    // eslint-disable-next-line no-console -- report output
    console.log(`${String(ours.total).padStart(5)} app · ${String(web.total).padStart(5)} website`);
    expect(ours.total).toBe(web.total);
    expect(ours.ids).toEqual(web.ids);
  });

  it('city counts: API city filter vs the website’s city pages (full list)', async () => {
    const res = await nodeFetch(`${API}projects`);
    const all = ((await res.json()) as Record<string, string | null>[]).filter(
      (p) => !isHiddenProject(p as never),
    );
    const norm = (value: string | null | undefined) => (value ?? '').toLowerCase().trim();

    const rows: string[] = [];
    for (const city of STATIC_CITIES) {
      const names = NAME_EQUIVALENTS[city.slug] ?? [norm(city.name)];
      const website = all.filter(
        (p) => names.includes(norm(p.cityName)) || norm(p.citySlug) === city.slug,
      ).length;
      const api = (await appListing({ city: city.slug, page: 1, limit: 1 })).total;
      if (api !== website) rows.push(`${city.slug.padEnd(20)} api ${api}  website ${website}`);
    }
    // eslint-disable-next-line no-console -- report output
    console.log(
      rows.length
        ? `City count differences (${rows.length}):\n  ${rows.join('\n  ')}`
        : 'City counts: all match',
    );
    expect(rows).toBeDefined();
  });
});
