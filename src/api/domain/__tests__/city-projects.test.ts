import {
  configurationTypes,
  localityOptions,
  makeLocalityResolver,
  matchesFilters,
  priceInCrores,
  sortProjects,
  statusCounts,
} from '../city-projects';
import { DEFAULT_FILTERS, type ListingFilters } from '../listing';

type P = Parameters<typeof matchesFilters>[0];
let nextId = 1;
const project = (overrides: Partial<P>): P => ({
  id: nextId++,
  projectName: 'Project',
  projectLocality: null,
  projectAddress: null,
  projectConfiguration: null,
  propertyTypeName: 'Residential',
  projectStatusName: 'Ready To Move',
  projectPrice: null,
  builderName: null,
  createdAt: null,
  ...overrides,
});
const filters = (f: Partial<ListingFilters>): ListingFilters => ({ ...DEFAULT_FILTERS, ...f });

describe('makeLocalityResolver', () => {
  const projects = [
    project({ projectLocality: 'Sector-12' }),
    project({ projectLocality: 'Sector 12 Greater Noida West' }),
    project({ projectLocality: 'sector 150' }),
    project({ projectLocality: 'Noida Extension' }),
    project({ projectLocality: null, projectAddress: 'Plot 4, Sector 75, Noida' }),
    project({ projectLocality: 'Techzone 4 West' }),
  ];
  const localityOf = makeLocalityResolver('Greater Noida', 'greater-noida', projects);

  it('normalises spelling, strips the city and merges directions with a plain twin', () => {
    expect(projects.map(localityOf)).toEqual([
      'Sector 12',
      'Sector 12', // "Greater Noida" removed, then "West" merged into the existing "Sector 12"
      'Sector 150',
      'Noida Extension',
      'Plot 4',
      'Techzone 4 West', // no plain "Techzone 4", so the direction stays
    ]);
  });

  it('lists localities by project count, then name', () => {
    expect(localityOptions(projects, localityOf)).toEqual([
      { name: 'Sector 12', count: 2 },
      { name: 'Noida Extension', count: 1 },
      { name: 'Plot 4', count: 1 },
      { name: 'Sector 150', count: 1 },
      { name: 'Techzone 4 West', count: 1 },
    ]);
  });

  it('strips legacy city names too (Dwarka on the Delhi page)', () => {
    const resolve = makeLocalityResolver('Delhi', 'delhi', []);
    expect(resolve(project({ projectLocality: 'Sector 25 Dwarka' }))).toBe('Sector 25');
  });
});

describe('configurationTypes (website extractTypesFromProjectConfiguration)', () => {
  it.each([
    ['2 BHK , 3 BHK , 4 BHK ', ['2 bhk', '3 bhk', '4 bhk']],
    ['3 BHK-3650 sq.ft, 4 BHK-4300 sq.ft', ['3 bhk', '4 bhk']],
    ['3/4 BHK', ['3 bhk', '4 bhk']],
    ['Shop, Office, Food Court', ['shop', 'office', 'food court']],
    ['Shops & SCO Plots', ['sco plots', 'shop']],
    ['Offices and Shop', ['office', 'shop']],
    ['SCO-900 sq.ft', []],
    ['4 BR Villa', ['4 br villa']],
    ['1 RK Studio Apartment', ['1 rk studio apartment']],
    ['1200 sq.ft', ['1200 sq ft']],
    [null, []],
  ])('%s', (input, expected) => {
    expect(configurationTypes(input)).toEqual(expected);
  });
});

describe('priceInCrores (website parsePriceToCrore)', () => {
  it.each([
    ['5.84', 5.84],
    ['0.75', 0.75],
    ['45 Lakh', 0.45],
    ['15.75 - 17.5 L', 0.1575],
    ['2.5 Cr', 2.5],
    ['7500000', 0.75],
    ['1,20,00,000', 1.2],
    ['Price on Request', null],
    [null, null],
    ['', null],
  ])('%s → %s', (input, expected) => {
    expect(priceInCrores(input)).toBe(expected);
  });
});

describe('matchesFilters', () => {
  const flat = project({
    projectConfiguration: '2 BHK, 3 BHK',
    projectPrice: '1.3',
    projectStatusName: 'New Launched',
    projectName: 'ACE Hanei',
    builderName: 'ACE Group',
  });
  const shops = project({
    propertyTypeName: 'Commercial',
    projectConfiguration: 'Shops, Food Court',
    projectPrice: '0.45',
    projectStatusName: 'Under Construction',
  });
  const villa = project({ projectConfiguration: '4 BR Villa', projectPrice: '6' });
  const big = project({ projectConfiguration: '5 BHK, 6 BHK', projectStatusName: 'Completed' });
  const studio = project({ projectConfiguration: '1 RK Studio Apartment' });
  const plot = project({ projectConfiguration: 'Plots', projectStatusName: 'Ultra Luxury' });

  it('applies tab, configuration and commercial type', () => {
    expect(matchesFilters(flat, filters({ tab: 'residential' }))).toBe(true);
    expect(matchesFilters(shops, filters({ tab: 'residential' }))).toBe(false);
    expect(matchesFilters(flat, filters({ bhk: '3-bhk' }))).toBe(true);
    expect(matchesFilters(flat, filters({ bhk: '4-bhk' }))).toBe(false);
    expect(matchesFilters(big, filters({ bhk: '5-plus-bhk' }))).toBe(true);
    expect(matchesFilters(flat, filters({ bhk: '5-plus-bhk' }))).toBe(false);
    expect(matchesFilters(villa, filters({ bhk: 'villa' }))).toBe(true);
    expect(matchesFilters(studio, filters({ bhk: '1-rk' }))).toBe(true);
    expect(matchesFilters(plot, filters({ bhk: 'plots' }))).toBe(true);
    expect(matchesFilters(shops, filters({ config: 'shops' }))).toBe(true);
    expect(matchesFilters(shops, filters({ config: 'food-court' }))).toBe(true);
    expect(matchesFilters(shops, filters({ config: 'office' }))).toBe(false);
  });

  it('applies status, budget and search', () => {
    expect(matchesFilters(flat, filters({ status: 'new' }))).toBe(true);
    expect(matchesFilters(big, filters({ status: 'ready' }))).toBe(true); // Completed counts as ready
    expect(matchesFilters(shops, filters({ status: 'under-construction' }))).toBe(true);
    expect(matchesFilters(plot, filters({ status: 'ultra-luxury' }))).toBe(true);
    expect(matchesFilters(shops, filters({ budget: 'under-50l' }))).toBe(true);
    expect(matchesFilters(flat, filters({ budget: '1-3cr' }))).toBe(true);
    expect(matchesFilters(villa, filters({ budget: 'above-5cr' }))).toBe(true);
    expect(matchesFilters(big, filters({ budget: 'above-5cr' }))).toBe(false); // no price
    expect(matchesFilters(flat, filters({ q: 'ace group' }))).toBe(true);
    expect(matchesFilters(flat, filters({ q: 'godrej' }))).toBe(false);
  });

  it('counts statuses for the quick chips', () => {
    expect(statusCounts([flat, shops, villa, big, plot])).toEqual({
      new: 1,
      'under-construction': 1,
      ready: 2,
      'ultra-luxury': 1,
    });
  });
});

describe('sortProjects', () => {
  const a = project({ projectPrice: '2', createdAt: '2026-01-01' });
  const b = project({ projectPrice: 'Price on Request', createdAt: '2026-03-01' });
  const c = project({ projectPrice: '0.9', createdAt: '2025-12-01' });

  it('keeps API order for relevance and puts unpriced projects last', () => {
    expect(sortProjects([a, b, c], 'relevance')).toEqual([a, b, c]);
    expect(sortProjects([a, b, c], 'price-low')).toEqual([c, a, b]);
    expect(sortProjects([a, b, c], 'price-high')).toEqual([a, c, b]);
    expect(sortProjects([a, b, c], 'newest')).toEqual([b, a, c]);
  });
});
