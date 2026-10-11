import projectListingPage from '@/api/__fixtures__/project-listing-page.json';
import { projectSummarySchema, type ProjectSummary } from '@/api/schemas/project';

import { buildSuggestions, findMatch } from '../suggestions';

const base = projectSummarySchema.parse(projectListingPage.projects[0]);
const project = (overrides: Partial<ProjectSummary>): ProjectSummary => ({ ...base, ...overrides });

const projects = [
  project({
    id: 1,
    projectName: 'ACE Hanei',
    slugURL: 'ace-hanei',
    projectLocality: 'Sector 12',
    cityName: 'Noida',
    citySlug: 'noida',
    builderName: 'ACE',
  }),
  project({
    id: 2,
    projectName: 'Ace Parkway',
    slugURL: 'ace-parkway',
    projectLocality: 'Sector 150',
    cityName: 'Noida',
    citySlug: 'noida',
    builderName: 'ACE',
  }),
  project({
    id: 3,
    projectName: 'Palace Heights',
    slugURL: 'palace-heights',
    projectLocality: 'Sector 150',
    cityName: 'Noida',
    citySlug: 'noida',
    builderName: 'X',
  }),
];
const builders = [
  { id: 6, builderName: 'ACE', slugUrl: 'ace' },
  { id: 7, builderName: ' Grace Developers', slugUrl: 'grace' },
  { id: 8, builderName: 'Ashiana Housing', slugUrl: 'ashiana-housing' },
];

describe('findMatch', () => {
  it('finds the query, preferring the start of a word', () => {
    expect(findMatch('Palace Ace Towers', 'ace')).toEqual([7, 10]);
    expect(findMatch('ACE Hanei', 'ace')).toEqual([0, 3]);
    expect(findMatch('Palace', 'ace')).toEqual([3, 6]);
    expect(findMatch('Hanei', 'ace')).toBeUndefined();
  });
});

describe('buildSuggestions', () => {
  it('needs at least two characters', () => {
    expect(buildSuggestions('a', { projects, builders })).toEqual([]);
  });

  it('groups projects, builders, localities and cities in that order', () => {
    const groups = buildSuggestions('ace', { projects, builders });
    expect(groups.map((group) => group.kind)).toEqual(['project', 'builder']);
    expect(groups[0]!.items[0]).toMatchObject({ label: 'ACE Hanei', href: '/project/ace-hanei' });
  });

  it('ranks word-start builder matches first and trims names', () => {
    const builderGroup = buildSuggestions('ace', { projects, builders }).find(
      (group) => group.kind === 'builder',
    );
    expect(builderGroup?.items.map((item) => item.label)).toEqual(['ACE', 'Grace Developers']);
  });

  it('never suggests hidden builders', () => {
    const groups = buildSuggestions('ashiana', { projects: [], builders });
    expect(groups.find((group) => group.kind === 'builder')).toBeUndefined();
  });

  it('turns matching project localities into city-filtered searches (deduplicated)', () => {
    const locality = buildSuggestions('sector 150', { projects, builders }).find(
      (group) => group.kind === 'locality',
    );
    expect(locality?.items).toHaveLength(1);
    expect(locality?.items[0]).toMatchObject({
      label: 'Sector 150',
      meta: 'Noida',
      href: '/projects/all?city=noida&q=Sector%20150',
    });
  });

  it('suggests cities, including legacy names', () => {
    const cities = buildSuggestions('gurgaon', { projects: [], builders: [] })[0];
    expect(cities).toMatchObject({ kind: 'city' });
    expect(cities?.items[0]).toMatchObject({
      label: 'Gurugram',
      href: '/projects/all?city=gurugram',
    });
  });

  it('marks the matched text for highlighting', () => {
    const [first] = buildSuggestions('hane', { projects, builders })[0]!.items;
    expect(first?.match).toEqual([4, 8]);
  });
});
