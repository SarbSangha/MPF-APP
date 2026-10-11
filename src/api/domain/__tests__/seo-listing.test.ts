import { parseSeoListingSlug } from '../seo-listing';

const pick = (slug: string) => {
  const page = parseSeoListingSlug(slug);
  return (
    page && {
      kind: page.kind,
      slug: page.slug,
      city: page.city,
      title: page.title,
      preset: page.preset,
    }
  );
};

describe('parseSeoListingSlug — every website pattern', () => {
  it.each([
    // City hubs (website CITY_HUB_PREFIXES)
    ['flats-in-noida', 'hub', 'flats-in-noida', 'Flats in Noida', { tab: 'residential' }],
    [
      'apartments-in-gurgaon',
      'hub',
      'apartments-in-gurugram',
      'Apartments in Gurugram',
      { tab: 'residential' },
    ],
    [
      'new-projects-in-greater-noida',
      'hub',
      'new-projects-in-greater-noida',
      'New Projects in Greater Noida',
      { status: 'new' },
    ],
    [
      'commercial-property-in-noida',
      'hub',
      'commercial-property-in-noida',
      'Commercial Property in Noida',
      { tab: 'commercial' },
    ],
    [
      'offices-and-shop-in-noida',
      'hub',
      'offices-and-shop-in-noida',
      'Offices and Shop in Noida',
      { tab: 'commercial' },
    ],
    // {floor}-in-{city}
    ['3-bhk-in-noida', 'floor', '3-bhk-in-noida', '3 BHK in Noida', { bhk: '3-bhk' }],
    ['3bhk-in-noida', 'floor', '3-bhk-in-noida', '3 BHK in Noida', { bhk: '3-bhk' }],
    ['7-bhk-in-gurugram', 'floor', '7-bhk-in-gurugram', '7 BHK in Gurugram', { bhk: '5-plus-bhk' }],
    [
      '1-rk-studio-in-noida',
      'floor',
      '1-rk-studio-in-noida',
      '1 RK Studio in Noida',
      { bhk: '1-rk' },
    ],
    ['plot-in-noida', 'floor', 'plot-in-noida', 'Plot in Noida', { bhk: 'plots' }],
    ['plots-in-noida', 'floor', 'plot-in-noida', 'Plot in Noida', { bhk: 'plots' }],
    ['villa-in-gurugram', 'floor', 'villa-in-gurugram', 'Villa in Gurugram', { bhk: 'villa' }],
    [
      '4-br-villa-in-gurugram',
      'floor',
      '4-br-villa-in-gurugram',
      '4 BR Villa in Gurugram',
      { bhk: 'villa' },
    ],
    ['shops-in-gurugram', 'floor', 'shops-in-gurugram', 'Shops in Gurugram', { config: 'shops' }],
    ['shop-in-gurugram', 'floor', 'shops-in-gurugram', 'Shops in Gurugram', { config: 'shops' }],
    ['offices-in-noida', 'floor', 'office-in-noida', 'Office in Noida', { config: 'office' }],
    [
      'food-court-in-noida',
      'floor',
      'food-court-in-noida',
      'Food Court in Noida',
      { config: 'food-court' },
    ],
    ['kiosk-in-noida', 'floor', 'kiosk-in-noida', 'Kiosk in Noida', { config: 'kiosk' }],
    [
      'restaurants-in-noida',
      'floor',
      'restaurant-in-noida',
      'Restaurant in Noida',
      { config: 'restaurant' },
    ],
    [
      'showroom-in-noida',
      'floor',
      'showroom-in-noida',
      'Showroom in Noida',
      { config: 'showroom' },
    ],
    [
      'sco-plots-in-gurugram',
      'floor',
      'sco-plots-in-gurugram',
      'SCO Plots in Gurugram',
      { config: 'sco-plots' },
    ],
    // {n}-bhk-{category}-in-{city}
    [
      '3-bhk-new-projects-in-noida',
      'compound',
      '3-bhk-new-projects-in-noida',
      '3 BHK New Projects in Noida',
      { bhk: '3-bhk', status: 'new' },
    ],
    [
      '2-bhk-apartments-in-noida',
      'compound',
      '2-bhk-apartments-in-noida',
      '2 BHK Apartments in Noida',
      { bhk: '2-bhk' },
    ],
    [
      '3-bhk-flats-in-noida',
      'compound',
      '3-bhk-flats-in-noida',
      '3 BHK Flats in Noida',
      { bhk: '3-bhk' },
    ],
    [
      '3-bhk-commercial-in-noida',
      'compound',
      '3-bhk-commercial-in-noida',
      '3 BHK Commercial in Noida',
      { tab: 'commercial' },
    ],
    [
      '2-bhk-offices-and-shop-in-noida',
      'compound',
      '2-bhk-offices-and-shop-in-noida',
      '2 BHK Offices and Shop in Noida',
      { tab: 'commercial' },
    ],
  ])('%s', (slug, kind, canonical, title, preset) => {
    expect(pick(slug)).toEqual({
      kind,
      slug: canonical,
      city: canonical.split('-in-')[1],
      title,
      preset,
    });
  });

  it.each([
    'flats-in-atlantis', // unknown city
    'life-in-harmony', // a project slug
    'ace-hanei',
    'flats-in-',
    '1200-sq.ft-in-noida', // no API filter
    '2-rk-studio-in-noida',
    'plot-new-projects-in-noida', // compound pages are BHK only
    'penthouse-in-noida',
    '',
  ])('%s is not an SEO page', (slug) => {
    expect(parseSeoListingSlug(slug)).toBeNull();
  });

  it('explains pages whose results may differ from the website', () => {
    expect(parseSeoListingSlug('offices-and-shop-in-noida')?.difference).toMatch(/office\/shop/);
    expect(parseSeoListingSlug('flats-in-noida')?.difference).toBeUndefined();
    expect(parseSeoListingSlug('3-bhk-flats-in-noida')?.difference).toMatch(/404/);
  });

  it('is case- and alias-insensitive', () => {
    expect(parseSeoListingSlug('Flats-In-Gurgaon')?.slug).toBe('flats-in-gurugram');
  });
});
