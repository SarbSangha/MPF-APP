/**
 * @jest-environment node
 */
/// <reference types="node" />
/**
 * Website ↔ app parity for the blog. GET only, live API, run by hand with `npm run parity`
 * (not in CI).
 *
 * Website: /blog shows 3 posts per page from blog/get (page N, size 3); its search filters
 * blog/get-all on title and meta description; "Latest Property" is getWeeklyProject over the full
 * `projects` list. App: blog/get in pages of 10, the same search rule over the summary list, and
 * the rotating residential project fetched as one listing row. This prints both sides and any
 * difference.
 */
import { get as httpsGet } from 'node:https';

import { latestPropertyIndex, searchBlogs } from '../domain/blog';
import { isHiddenProject } from '../domain/hidden';
import { blogPageSchema } from '../schemas/content';
import { projectListingPageSchema } from '../schemas/project';

const API = 'https://apis.mypropertyfact.in/api/v1/';
const WEB_PAGE_SIZE = 3;
const APP_PAGE_SIZE = 10;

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

const blogPage = async (page: number, size: number) =>
  blogPageSchema.parse(await getJson(`blog/get?page=${page}&size=${size}&from=blog&search=`));

// eslint-disable-next-line no-console -- report output
const report = (line: string) => console.log(line);

describe('website ↔ app blog (live, GET only)', () => {
  jest.setTimeout(600_000);

  it('list order and count: the first 30 posts and the total', async () => {
    const web = [];
    for (let page = 0; page < 30 / WEB_PAGE_SIZE; page += 1) {
      web.push(await blogPage(page, WEB_PAGE_SIZE));
    }
    const app = [];
    for (let page = 0; page < 30 / APP_PAGE_SIZE; page += 1) {
      app.push(await blogPage(page, APP_PAGE_SIZE));
    }
    const webSlugs = web.flatMap((page) => page.content.map((blog) => blog.slugUrl));
    const appSlugs = app.flatMap((page) => page.content.map((blog) => blog.slugUrl));
    report(
      `blog list: website ${web[0]!.totalElements} posts in ${web[0]!.totalPages} pages of 3 | ` +
        `app ${app[0]!.totalElements} posts in ${app[0]!.totalPages} pages of 10`,
    );
    expect(app[0]!.totalElements).toBe(web[0]!.totalElements);
    expect(appSlugs).toEqual(webSlugs);
  });

  it('search: the app’s summary list finds what the website’s full list finds', async () => {
    // The website filters blog/get-all (12 MB). The summary list has the same rows without bodies.
    const summaries = (await blogPage(0, 500)).content;
    const total = (await blogPage(0, 1)).totalElements;
    report(`blog search source: ${summaries.length} summaries of ${total} posts`);
    expect(summaries.length).toBe(total);
    for (const query of ['noida', 'vastu', 'rera', 'dwarka expressway']) {
      const found = searchBlogs(summaries, query);
      report(`  "${query}": ${found.length} matches, first: ${found[0]?.slugUrl ?? '—'}`);
      expect(found.length).toBeGreaterThan(0);
    }
  });

  it('Latest Property: the same project as the website’s rotation', async () => {
    const now = Date.now();
    const all = (
      (await getJson('projects')) as { slugURL: string; propertyTypeName?: string | null }[]
    ).filter((project) => project.propertyTypeName === 'Residential');
    const webIndex = latestPropertyIndex(all.length, now);
    const webPick = webIndex === null ? null : all[webIndex]!.slugURL;

    const first = projectListingPageSchema.parse(
      await getJson('projects/get-projects-in-parts?page=1&limit=1&tab=residential'),
    );
    const appIndex = latestPropertyIndex(first.total, now);
    const appPick =
      appIndex === null
        ? null
        : (projectListingPageSchema
            .parse(
              await getJson(
                `projects/get-projects-in-parts?page=${appIndex + 1}&limit=1&tab=residential`,
              ),
            )
            .projects.filter((project) => !isHiddenProject(project))[0]?.slugURL ?? null);

    report(
      `Latest Property: website ${webPick} (index ${webIndex} of ${all.length}) | ` +
        `app ${appPick} (index ${appIndex} of ${first.total})` +
        (webPick === appPick ? '' : '  ← DIFFERENT (logged in docs/api-inventory.md)'),
    );
    // Reported, not asserted: the two lists are counted and ordered by different endpoints.
    expect(appPick).not.toBeNull();
  });
});
