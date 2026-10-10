import { budgetApiValue, BUDGETS } from '../budget';
import { canonicalCitySlug, findCity, legacySlugsFor } from '../cities';
import {
  isHiddenBuilder,
  isHiddenProject,
  isHiddenProjectSlug,
  withoutHiddenProjects,
} from '../hidden';
import { STATIC_CITIES } from '../static-cities';
import { statusFromId, statusFromName } from '../status';

describe('hidden builders and projects', () => {
  it('hides every ashiana project slug', () => {
    expect(isHiddenProjectSlug('ashiana-anmol')).toBe(true);
    expect(isHiddenProjectSlug('Ashiana-New-Project')).toBe(true);
    expect(isHiddenProjectSlug('ace-hanei')).toBe(false);
    expect(isHiddenProjectSlug(null)).toBe(false);
  });

  it('hides the builder by slug or name', () => {
    expect(isHiddenBuilder({ slug: 'ashiana-housing' })).toBe(true);
    expect(isHiddenBuilder({ name: 'Ashiana Housing Ltd' })).toBe(true);
    expect(isHiddenBuilder({ slug: 'ace', name: 'ACE' })).toBe(false);
  });

  it('hides projects of a hidden builder even with an unrelated slug', () => {
    expect(isHiddenProject({ slugURL: 'some-tower', builderName: 'Ashiana' })).toBe(true);
  });

  it('filters lists', () => {
    const list = [
      { slugURL: 'ace-hanei', builderSlug: 'ace' },
      { slugURL: 'ashiana-amarah', builderSlug: 'ashiana-housing' },
    ];
    expect(withoutHiddenProjects(list).map((p) => p.slugURL)).toEqual(['ace-hanei']);
  });
});

describe('city aliases', () => {
  it('maps legacy slugs to canonical ones', () => {
    expect(canonicalCitySlug('gurgaon')).toBe('gurugram');
    expect(canonicalCitySlug('Dwarka')).toBe('delhi');
    expect(canonicalCitySlug('noida')).toBe('noida');
  });

  it('keeps cities the website keeps separate', () => {
    expect(canonicalCitySlug('north-goa')).toBe('north-goa');
    expect(canonicalCitySlug('noida-extension')).toBe('noida-extension');
    expect(canonicalCitySlug('greater-noida')).toBe('greater-noida');
  });

  it('lists legacy slugs for a canonical city', () => {
    expect(legacySlugsFor('gurugram')).toEqual(['gurgaon']);
    expect(legacySlugsFor('noida')).toEqual([]);
  });

  it('resolves aliases when looking up the static list', () => {
    expect(findCity('gurgaon')?.name).toBe('Gurugram');
  });

  it('static list has no legacy aliases and no duplicates', () => {
    const slugs = STATIC_CITIES.map((city) => city.slug);
    expect(slugs).not.toContain('gurgaon');
    expect(slugs).not.toContain('dwarka');
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});

describe('project status', () => {
  it('maps detail IDs to names', () => {
    expect(statusFromId(3)).toMatchObject({ key: 'new-launch', label: 'New Launch' });
    expect(statusFromId(99)).toBeUndefined();
  });

  it('maps listing names case-insensitively', () => {
    expect(statusFromName('Ready To Move')?.key).toBe('ready-to-move');
    expect(statusFromName('under construction')?.key).toBe('under-construction');
  });
});

describe('budget', () => {
  it('sends the website labels the API expects', () => {
    expect(budgetApiValue('up-to-1cr')).toBe('Up to 1Cr*');
    expect(BUDGETS).toHaveLength(5);
  });
});
