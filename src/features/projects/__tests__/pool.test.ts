import projectListingPage from '@/api/__fixtures__/project-listing-page.json';
import { DEFAULT_FILTERS } from '@/api/domain/listing';
import { projectListingPageSchema, type ProjectSummary } from '@/api/schemas/project';

import { filterPool, usesPool } from '../hooks';
import type { LocalPool } from '../listing-store';

const base = projectListingPageSchema.parse(projectListingPage).projects[0]!;
const row = (id: number, over: Partial<ProjectSummary>): ProjectSummary => ({
  ...base,
  id,
  ...over,
});
const projects = [
  row(1, {
    citySlug: 'noida',
    cityName: 'Noida',
    projectPrice: '3',
    projectStatusName: 'New Launched',
  }),
  row(2, {
    citySlug: 'gurgaon',
    cityName: 'Gurgaon',
    projectPrice: '1',
    projectStatusName: 'Ready To Move',
  }),
  row(3, {
    citySlug: null,
    cityName: 'Gurugram',
    projectPrice: '2',
    projectStatusName: 'Ready To Move',
  }),
];
const pool = (mode: LocalPool['mode']): LocalPool => ({
  mode,
  projects,
  localities: [],
  localityOf: () => '',
  isPending: false,
  error: null,
  refetch: () => undefined,
});

describe('local pool', () => {
  it('builder pages ("all") always use the pool; city pages only with a locality', () => {
    expect(usesPool(pool('all'), DEFAULT_FILTERS)).toBe(true);
    expect(usesPool(pool('locality'), DEFAULT_FILTERS)).toBe(false);
    expect(usesPool(pool('locality'), { ...DEFAULT_FILTERS, locality: 'Sector 150' })).toBe(true);
    expect(usesPool(undefined, DEFAULT_FILTERS)).toBe(false);
  });

  it('"all" mode filters by city (aliases and names), status, and sorts on the device', () => {
    const ids = (filters: Partial<typeof DEFAULT_FILTERS>) =>
      filterPool(pool('all'), { ...DEFAULT_FILTERS, ...filters }).map((p) => p.id);
    expect(ids({})).toEqual([1, 2, 3]);
    expect(ids({ city: 'gurugram' })).toEqual([2, 3]);
    expect(ids({ status: 'ready' })).toEqual([2, 3]);
    expect(ids({ sort: 'price-low' })).toEqual([2, 3, 1]);
  });
});
