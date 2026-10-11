import { toListingQuery } from '../../endpoints/projects';
import {
  activeChips,
  activeFilterCount,
  CATEGORY_PRESETS,
  DEFAULT_FILTERS,
  filtersFromParams,
  paramsFromFilters,
  toListingParams,
  updateFilters,
  type ListingFilters,
} from '../listing';

const base = DEFAULT_FILTERS;
const apiQuery = (filters: ListingFilters) =>
  toListingQuery({ ...toListingParams(filters), page: 1 });

describe('filters → API query (website values)', () => {
  it('defaults send no filters', () => {
    expect(apiQuery(base)).toMatchObject({
      tab: undefined,
      sort: undefined,
      city: undefined,
      budget: undefined,
      bhkType: undefined,
      configType: undefined,
      quick: undefined,
      q: undefined,
    });
  });

  it.each([
    [{ city: 'noida' }, { city: 'Noida' }],
    [{ budget: '1-3cr' }, { budget: '1-3 Cr*' }],
    [{ budget: 'under-50l' }, { budget: 'Under 50 Lakhs*' }],
    [{ bhk: '3-bhk' }, { bhkType: '3 BHK', tab: 'residential' }],
    [{ bhk: '1-rk' }, { bhkType: '1 RK', tab: 'residential' }],
    [{ bhk: '5-plus-bhk' }, { bhkType: '5+ BHK', tab: 'residential' }],
    [{ bhk: 'plots' }, { bhkType: 'Plots', tab: 'residential' }],
    [{ config: 'food-court' }, { configType: 'food-court', tab: 'commercial' }],
    [{ status: 'new' }, { quick: 'new' }],
    [{ status: 'ready' }, { quick: 'ready' }],
    [{ sort: 'price-low' }, { sort: 'price-low' }],
    [{ sort: 'newest' }, { sort: 'newest' }],
    [{ q: '  ace  ' }, { q: 'ace' }],
  ] as [Partial<ListingFilters>, Record<string, string>][])('%j → %j', (change, expected) => {
    let filters = base;
    for (const [key, value] of Object.entries(change)) {
      filters = updateFilters(filters, key as keyof ListingFilters, value as never);
    }
    expect(apiQuery(filters)).toMatchObject(expected);
  });

  it('combines filters', () => {
    const filters: ListingFilters = {
      ...base,
      city: 'gurgaon',
      budget: 'above-5cr',
      bhk: '4-bhk',
      status: 'ready',
      sort: 'price-high',
    };
    expect(apiQuery(filters)).toMatchObject({
      city: 'Gurugram',
      budget: 'Above 5 Cr*',
      bhkType: '4 BHK',
      quick: 'ready',
      sort: 'price-high',
    });
  });
});

describe('updateFilters compatibility rules', () => {
  it('a commercial type drops the BHK and switches to Commercial', () => {
    const residential = updateFilters(base, 'bhk', '3-bhk');
    const commercial = updateFilters(residential, 'config', 'shops');
    expect(commercial).toMatchObject({ tab: 'commercial', config: 'shops' });
    expect(commercial.bhk).toBeUndefined();
  });

  it('switching tab drops the other side’s configuration', () => {
    expect(
      updateFilters({ ...base, bhk: '2-bhk', tab: 'residential' }, 'tab', 'commercial').bhk,
    ).toBeUndefined();
    expect(
      updateFilters({ ...base, config: 'office', tab: 'commercial' }, 'tab', 'residential').config,
    ).toBeUndefined();
  });

  it('changing city keeps every other filter', () => {
    const filters = {
      ...base,
      budget: '1-3cr',
      bhk: '3-bhk',
      tab: 'residential',
    } as ListingFilters;
    expect(updateFilters(filters, 'city', 'Gurgaon')).toEqual({ ...filters, city: 'gurugram' });
  });

  it('clearing restores defaults', () => {
    expect(updateFilters({ ...base, sort: 'newest' }, 'sort', undefined).sort).toBe('relevance');
    expect(updateFilters({ ...base, tab: 'commercial' }, 'tab', undefined).tab).toBe('all');
    expect('city' in updateFilters({ ...base, city: 'noida' }, 'city', undefined)).toBe(false);
    expect('q' in updateFilters(base, 'q', '   ')).toBe(false);
  });
});

describe('route params ↔ filters', () => {
  it('round-trips', () => {
    const filters: ListingFilters = {
      tab: 'residential',
      sort: 'price-low',
      city: 'noida',
      budget: '1-3cr',
      bhk: '3-bhk',
      status: 'new',
      q: 'ace',
    };
    expect(filtersFromParams(paramsFromFilters(filters))).toEqual(filters);
  });

  it('keeps URLs short by omitting defaults', () => {
    expect(paramsFromFilters(base)).toEqual({});
    expect(paramsFromFilters({ ...base, city: 'noida', bhk: '3-bhk', tab: 'residential' })).toEqual(
      {
        city: 'noida',
        bhk: '3-bhk',
        tab: 'residential',
      },
    );
  });

  it('ignores invalid or unknown values', () => {
    expect(
      filtersFromParams({ city: 'atlantis', bhk: '9-bhk', sort: 'random', budget: '<script>' }),
    ).toEqual(base);
  });

  it('resolves city aliases from links', () => {
    expect(filtersFromParams({ city: 'gurgaon' }).city).toBe('gurugram');
  });

  it('applies category presets, with URL params on top', () => {
    expect(filtersFromParams({}, CATEGORY_PRESETS.commercial)).toMatchObject({ tab: 'commercial' });
    expect(filtersFromParams({}, CATEGORY_PRESETS['new-launches'])).toMatchObject({
      status: 'new',
    });
    expect(filtersFromParams({ bhk: '2-bhk' }, CATEGORY_PRESETS.plots)).toMatchObject({
      bhk: '2-bhk',
      tab: 'residential',
    });
  });
});

describe('active chips and count', () => {
  it('labels every active filter', () => {
    const filters: ListingFilters = {
      ...base,
      city: 'noida',
      budget: 'up-to-1cr',
      bhk: '2-bhk',
      tab: 'residential',
      status: 'under-construction',
      q: 'ace',
    };
    expect(activeChips(filters).map((chip) => chip.label)).toEqual([
      '“ace”',
      'Noida',
      'Residential',
      'Up to 1 Cr',
      '2 BHK',
      'Under Construction',
    ]);
    expect(activeFilterCount(filters)).toBe(5);
  });
});

describe('locked filters and locality (city and SEO pages)', () => {
  const preset = { city: 'noida', tab: 'residential' as const };

  it('ignores URL params for locked keys and keeps them out of URL, chips and count', () => {
    const filters = filtersFromParams({ city: 'gurugram', locality: ' Sector 150 ' }, preset, [
      'city',
    ]);
    expect(filters).toMatchObject({ city: 'noida', locality: 'Sector 150', tab: 'residential' });
    expect(paramsFromFilters(filters, ['city'])).toEqual({
      locality: 'Sector 150',
      tab: 'residential',
    });
    expect(activeChips(filters, ['city']).map((chip) => chip.key)).toEqual(['locality', 'tab']);
    expect(activeFilterCount(filters, ['city'])).toBe(2);
    // Unlocked, the city is a normal filter
    expect(activeFilterCount(filters)).toBe(3);
  });

  it('locality has no API parameter and survives tab changes; blank clears it', () => {
    const filters = filtersFromParams({ locality: 'Sector 150' });
    expect(toListingParams(filters)).not.toHaveProperty('locality');
    expect(updateFilters(filters, 'tab', 'commercial').locality).toBe('Sector 150');
    expect(updateFilters(filters, 'locality', '  ')).not.toHaveProperty('locality');
  });
});
