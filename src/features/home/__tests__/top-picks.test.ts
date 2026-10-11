import projectListingPage from '@/api/__fixtures__/project-listing-page.json';
import { projectSummarySchema, type ProjectSummary } from '@/api/schemas/project';
import { TOP_PICKS } from '@/config/home';

import { featuredBuilderIndex, newestResidential, selectTopPicks } from '../top-picks';

const base = projectSummarySchema.parse(projectListingPage.projects[0]);
const p = (slug: string, overrides: Partial<ProjectSummary> = {}): ProjectSummary => ({
  ...base,
  slugURL: slug,
  propertyTypeName: 'Residential',
  ...overrides,
});

const DAY = 24 * 60 * 60 * 1000;

describe('featuredBuilderIndex (website TOP_PICKS_PERIOD_MS rotation)', () => {
  it('changes every 4 days and cycles through the builders', () => {
    const start = TOP_PICKS.periodMs * 10; // index 0 of a period boundary for 5 builders
    expect(featuredBuilderIndex(start)).toBe(0);
    expect(featuredBuilderIndex(start + 3 * DAY)).toBe(0);
    expect(featuredBuilderIndex(start + 4 * DAY)).toBe(1);
    expect(featuredBuilderIndex(start + 4 * DAY * 5)).toBe(0);
  });

  it('matches the website formula for a real date', () => {
    const now = Date.UTC(2026, 9, 12);
    expect(featuredBuilderIndex(now)).toBe(
      Math.floor(now / (4 * DAY)) % TOP_PICKS.rotationBuilders.length,
    );
  });
});

describe('newestResidential', () => {
  it('keeps residential projects, newest by updatedAt, then createdAt', () => {
    const list = [
      p('old', { updatedAt: '2025-01-01T00:00:00' }),
      p('shop', { propertyTypeName: 'Commercial', updatedAt: '2027-01-01T00:00:00' }),
      p('new', { updatedAt: '2026-06-01T00:00:00' }),
      p('created-only', { updatedAt: null, createdAt: '2026-03-01T00:00:00' }),
    ];
    expect(newestResidential(list).map((x) => x.slugURL)).toEqual(['new', 'created-only', 'old']);
  });
});

describe('selectTopPicks', () => {
  const builderProjects = {
    'saya-homes': [p('saya-a', { updatedAt: '2026-01-01T00:00:00' })],
    eldeco: [p('eldeco-a', { updatedAt: '2026-02-01T00:00:00' })],
  };

  it('shows pinned projects in order when they resolve', () => {
    const pinned = [p('eldeco-7-peaks-residences'), p('exotica-132')];
    expect(selectTopPicks({ pinned, builderProjects, now: 0 }).map((x) => x.slugURL)).toEqual([
      'eldeco-7-peaks-residences',
      'exotica-132',
    ]);
  });

  it('falls back to the featured builder’s newest residential project', () => {
    const now = TOP_PICKS.periodMs * 11; // index 1 → eldeco
    expect(selectTopPicks({ pinned: [], builderProjects, now }).map((x) => x.slugURL)).toEqual([
      'eldeco-a',
    ]);
  });

  it('uses the first builder with projects when the featured one has none', () => {
    const now = TOP_PICKS.periodMs * 12; // index 2 → m3m (no projects)
    expect(selectTopPicks({ pinned: [], builderProjects, now }).map((x) => x.slugURL)).toEqual([
      'saya-a',
    ]);
  });

  it('returns nothing when nothing resolves', () => {
    expect(selectTopPicks({ pinned: [], builderProjects: {}, now: 0 })).toEqual([]);
  });
});
