import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { filtersFromParams, type RouteParams } from '@/api/domain/listing';
import { findCity } from '@/api/domain/cities';

import { menuSections } from '../menu';

const app = join(__dirname, '../../app');
const on = { accounts: true, postProperty: true, push: true } as never;
const off = { accounts: false, postProperty: false, push: false } as never;

/** The route file an href opens (static or a [param] folder) */
function routeExists(href: string): boolean {
  const path = href.split('?')[0]!.replace(/^\//, '');
  const [first, second] = path.split('/');
  if (!second) {
    return [`${first}.tsx`, `${first}/index.tsx`, `(tabs)/${first}.tsx`].some((file) =>
      existsSync(join(app, file)),
    );
  }
  return (
    existsSync(join(app, first!, `${second}.tsx`)) ||
    ['[slug].tsx', '[category].tsx'].some((file) => existsSync(join(app, first!, file)))
  );
}

describe('Menu (99acres-style "All categories")', () => {
  it('every tile opens an existing app screen', () => {
    for (const section of menuSections(on)) {
      for (const group of section.groups) {
        for (const item of group.items)
          expect([item.href, routeExists(item.href)]).toEqual([item.href, true]);
      }
    }
  });

  it('listing tiles only use filter values the listing understands (nothing dropped)', () => {
    for (const section of menuSections(on)) {
      for (const item of section.groups.flatMap((group) => group.items)) {
        const [path, query] = item.href.split('?');
        if (!path!.startsWith('/projects/') || !query) continue;
        const params = Object.fromEntries(new URLSearchParams(query)) as RouteParams;
        const filters = filtersFromParams(params) as unknown as Record<string, string>;
        for (const [key, value] of Object.entries(params))
          expect([item.key, filters[key]]).toEqual([item.key, value]);
      }
    }
  });

  it('city tiles are app cities', () => {
    const cities = menuSections(on).find((section) => section.key === 'cities')!;
    for (const item of cities.groups[0]!.items) {
      expect(findCity(item.key.replace('city:', ''))).toBeDefined();
    }
  });

  it('no rent, PG or lease (MPF has new projects to buy); Post Property and the profile follow the build', () => {
    const keys = (features: never) => menuSections(features).map((section) => section.key);
    expect(keys(on)).toEqual([
      'post',
      'residential',
      'commercial',
      'cities',
      'insights',
      'account',
    ]);
    expect(keys(off)).toEqual(['residential', 'commercial', 'cities', 'insights', 'account']);
    const support = (features: never) =>
      menuSections(features)
        .find((section) => section.key === 'account')!
        .groups.find((group) => group.key === 'support')!
        .items.map((item) => item.key);
    expect(support(on)).toContain('profile');
    expect(support(off)).not.toContain('profile');
  });
});
