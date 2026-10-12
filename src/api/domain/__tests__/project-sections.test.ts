import projectListingPage from '../../__fixtures__/project-listing-page.json';
import { projectListingPageSchema, type ProjectSummary } from '../../schemas/project';
import {
  formatDistanceKm,
  locationFacts,
  mapsSearchUrl,
  nearbyIconFile,
  priceRangeProjects,
  similarProjects,
  whyBullets,
} from '../project-sections';

const base = projectListingPageSchema.parse(projectListingPage).projects[0]!;
const row = (id: number, over: Partial<ProjectSummary>): ProjectSummary => ({
  ...base,
  id,
  slugURL: `p-${id}`,
  ...over,
});

describe('whyBullets (website extractBullets)', () => {
  it('first sentences of 10–160 characters, at most 4', () => {
    const html =
      '<p>Introducing ACE HANEI, a landmark project. Spread over 26,000 sq. meters! Short. Close to the metro? Fifth sentence here today.</p><p>Sixth sentence is here.</p>';
    expect(whyBullets(html)).toEqual([
      'Introducing ACE HANEI, a landmark project.',
      'Spread over 26,000 sq.',
      'Close to the metro?',
      'Fifth sentence here today.',
    ]);
    expect(whyBullets('')).toEqual([]);
    expect(whyBullets('<p>Tiny.</p>')).toEqual([]);
  });
});

describe('location', () => {
  it('distance in Km (website formatDistanceKm)', () => {
    expect(formatDistanceKm('2')).toBe('2 Km');
    expect(formatDistanceKm('8.9 Km')).toBe('8.9 Km');
    expect(formatDistanceKm(' ')).toBe('');
    expect(formatDistanceKm(null)).toBe('');
  });

  it('nearby icon by name containment (website findNearbyIcon)', () => {
    const catalog = [
      { benefitName: 'Hospital', benefitIcon: 'hospital.png' },
      { benefitName: 'School', benefitIcon: 'school.png' },
    ];
    expect(nearbyIconFile('GD Goenka International School', catalog)).toBe('school.png');
    expect(nearbyIconFile('Yatharth Super Speciality Hospital', catalog)).toBe('hospital.png');
    expect(nearbyIconFile('Gaur City Mall', catalog)).toBeNull();
    expect(nearbyIconFile('', catalog)).toBeNull();
  });

  it('facts and the maps search URL', () => {
    const project = {
      projectName: 'ACE Hanei',
      projectLocality: 'Sector 12',
      city: null,
      state: ' ',
    };
    expect(locationFacts(project)).toEqual({
      address: 'Sector 12',
      city: null,
      state: null,
      country: 'India',
    });
    expect(mapsSearchUrl(project, 'android')).toBe(
      'https://www.google.com/maps/search/?api=1&query=ACE%20Hanei%2C%20Sector%2012%2C%20India',
    );
    expect(mapsSearchUrl(project, 'ios')).toBe(
      'https://maps.apple.com/?q=ACE%20Hanei%2C%20Sector%2012%2C%20India',
    );
  });
});

describe('similar and price-range projects (website rules)', () => {
  const me = { id: 1, city: 'Noida', propertyTypeName: 'Residential', projectPrice: '2' };
  const pool = [
    row(1, { cityName: 'Noida', propertyTypeName: 'Residential', projectPrice: '2' }),
    row(2, { cityName: 'Noida', propertyTypeName: 'Residential', projectPrice: '2.4' }),
    row(3, { cityName: 'Noida', propertyTypeName: 'Commercial', projectPrice: '1.9' }),
    row(4, { cityName: 'noida', propertyTypeName: 'Residential', projectPrice: '1.6' }),
    row(5, { cityName: 'Gurugram', propertyTypeName: 'Residential', projectPrice: '2' }),
    row(6, {
      cityName: 'Noida',
      propertyTypeName: 'Residential',
      projectPrice: 'Price on Request',
    }),
    row(7, { cityName: 'Noida', propertyTypeName: 'Residential', projectPrice: '2.6' }),
  ];

  it('similar: exact city name, same type, not itself, list order', () => {
    expect(similarProjects(pool, me).map((p) => p.id)).toEqual([2, 6, 7]);
  });

  it('similar: none for a project without a city', () => {
    expect(similarProjects([...pool, row(8, { cityName: null })], { ...me, city: null })).toEqual(
      [],
    );
  });

  it('price range: same city (any case), ±25%, closest first, priced only', () => {
    // 2 Cr ±25% = 1.5–2.5: 3 (1.9), 2 (2.4), 4 (1.6); 7 (2.6) is out
    expect(priceRangeProjects(pool, me).map((p) => p.id)).toEqual([3, 2, 4]);
    expect(priceRangeProjects(pool, { ...me, projectPrice: 'Price on Request' })).toEqual([]);
    expect(priceRangeProjects(pool, { ...me, city: null })).toEqual([]);
  });
});
