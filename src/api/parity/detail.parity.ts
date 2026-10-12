/**
 * @jest-environment node
 */
/// <reference types="node" />
/**
 * Website ↔ app parity for project-detail related lists and builder pages. GET only, live API,
 * run by hand with `npm run parity` (not in CI).
 *
 * Website: similar projects and "projects in your price range" are computed from its full
 * project list ((projects)/[slug]/page.js, getProjectsInPriceRange); the builder page lists
 * builder/get's projects. App: the same rules (domain/project-sections.ts) on the city's own list
 * (city/get) and the same builder/get list. This prints both sides and any difference.
 */
import { get as httpsGet } from 'node:https';

import { priceInCrores } from '../domain/city-projects';
import { isHiddenProject, withoutHiddenProjects } from '../domain/hidden';
import { priceRangeProjects, similarProjects, SIMILAR_MAX } from '../domain/project-sections';
import { STATIC_CITIES } from '../domain/static-cities';
import { builderDetailSchema, cityDetailSchema } from '../schemas/catalog';
import { projectDetailSchema, type ProjectSummary } from '../schemas/project';

const API = 'https://apis.mypropertyfact.in/api/v1/';

function getJson(path: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    httpsGet(`${API}${path}`, { headers: { Accept: 'application/json' } }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk: string) => (body += chunk));
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (error) {
          reject(error instanceof Error ? error : new Error(String(error)));
        }
      });
    }).on('error', reject);
  });
}

type Row = ProjectSummary & { builderSlug?: string | null };
const norm = (value: string | null | undefined) =>
  (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

/** Projects with a city, across the busiest cities and both property types. */
const PROJECTS = [
  'eldeco-7-peaks-residences',
  'exotica-132',
  'ace-153',
  'm3m-jewel',
  'godrej-woods',
  'ats-pious-hideaways',
];
const BUILDERS = ['ace', 'eldeco', 'm3m', 'godrej-properties', 'ats'];

describe('website ↔ app project-detail lists (live, GET only)', () => {
  jest.setTimeout(600_000);
  let all: Row[] = [];

  beforeAll(async () => {
    all = ((await getJson('projects')) as Row[]).filter((row) => !isHiddenProject(row as never));
  });

  it.each(PROJECTS)('similar and price-range projects: %s', async (slug) => {
    const raw = await getJson(`projects/get/${slug}`);
    const parsed = projectDetailSchema.safeParse(raw);
    if (!parsed.success) {
      // eslint-disable-next-line no-console -- report output
      console.log(`${slug.padEnd(30)} not available (skipped)`);
      return;
    }
    const detail = parsed.data;
    const citySlug = STATIC_CITIES.find((c) => c.name.toLowerCase() === norm(detail.city))?.slug;

    // Website rules on the full list
    const webSimilar = detail.city
      ? all
          .filter(
            (item) =>
              item.cityName === detail.city &&
              item.propertyTypeName === detail.propertyTypeName &&
              item.id !== detail.id,
          )
          .slice(0, SIMILAR_MAX)
      : [];
    const ref = priceInCrores(detail.projectPrice);
    const webPrice =
      ref && detail.city
        ? all
            .filter((item) => item.id !== detail.id && norm(item.cityName) === norm(detail.city))
            .map((item) => ({ item, price: priceInCrores(item.projectPrice) }))
            .filter(
              (e): e is { item: Row; price: number } =>
                e.price !== null && e.price >= ref * 0.75 && e.price <= ref * 1.25,
            )
            .sort((a, b) => Math.abs(a.price - ref) - Math.abs(b.price - ref))
            .slice(0, 12)
            .map((e) => e.item)
        : [];

    // App: same rules on city/get
    const pool = citySlug
      ? withoutHiddenProjects(
          cityDetailSchema.parse(await getJson(`city/get/${citySlug}`)).projectList,
        )
      : [];
    const appSimilar = similarProjects(pool, detail);
    const appPrice = priceRangeProjects(pool, detail);

    const ids = (rows: { id: number }[]) => rows.map((row) => row.id);
    const sameSet = (a: number[], b: number[]) =>
      a.length === b.length && [...a].sort().join() === [...b].sort().join();
    const describeDiff = (label: string, app: number[], web: number[]) =>
      `${label} app ${app.length} · website ${web.length} · ${
        app.join() === web.join()
          ? 'identical'
          : sameSet(app, web)
            ? 'same projects, other order'
            : 'DIFFERENT'
      }`;
    // eslint-disable-next-line no-console -- report output
    console.log(
      `${slug.padEnd(30)} city ${String(detail.city).padEnd(14)} ${describeDiff(
        'similar',
        ids(appSimilar),
        ids(webSimilar),
      )} | ${describeDiff('price range', ids(appPrice), ids(webPrice))}`,
    );
    expect(Array.isArray(appSimilar)).toBe(true);
  });

  it.each(BUILDERS)('builder page projects: %s', async (slug) => {
    const raw = await getJson(`builder/get/${slug}`);
    const parsed = builderDetailSchema.safeParse(raw);
    if (!parsed.success) {
      // eslint-disable-next-line no-console -- report output
      console.log(`${slug.padEnd(22)} not available (skipped)`);
      return;
    }
    // Both the website and the app list builder/get's projects with hidden ones removed
    const app = withoutHiddenProjects(parsed.data.projectList);
    const fromFullList = all.filter((row) => norm(row.builderSlug) === slug);
    // eslint-disable-next-line no-console -- report output
    console.log(
      `${slug.padEnd(22)} app = website (builder/get) ${app.length} · full list filtered by builderSlug ${fromFullList.length}`,
    );
    expect(app.length).toBe(parsed.data.projectList.filter((p) => !isHiddenProject(p)).length);
  });
});
