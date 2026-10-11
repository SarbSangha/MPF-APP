import { mapIncomingLink, parseListingSlug } from '../deep-links';

const web = (path: string) => `https://www.mypropertyfact.in${path}`;

describe('mapIncomingLink — website URLs', () => {
  it.each([
    // Projects live at the website root
    ['/ace-hanei', '/project/ace-hanei'],
    ['/ace-hanei?utm_source=whatsapp', '/project/ace-hanei'],
    ['/ACE-Hanei/', '/project/ace-hanei'],
    // Listing (SEO) pages
    ['/flats-in-noida', '/listing/flats/noida'],
    ['/new-projects-in-gurugram', '/listing/new-projects/gurugram'],
    ['/apartments-in-gurgaon', '/listing/apartments/gurugram'],
    ['/commercial-property-in-noida', '/listing/commercial-property/noida'],
    ['/3-bhk-flats-in-noida', '/listing/3-bhk-flats/noida'],
    ['/shops-in-noida', '/listing/shops/noida'],
    // Sections
    ['/builder/ace', '/builder/ace'],
    ['/city/noida', '/city/noida'],
    ['/city/gurgaon', '/city/gurugram'],
    ['/blog', '/blog'],
    [
      '/blog/commercial-real-estate-consultants-noida-investors',
      '/blog/commercial-real-estate-consultants-noida-investors',
    ],
    ['/projects', '/projects/all'],
    ['/projects/residential', '/projects/residential'],
    ['/about-us', '/about'],
    ['/contact-us', '/contact'],
    ['/privacy-policy', '/privacy'],
    ['/join-our-team', '/careers'],
    ['/', '/'],
    ['', '/'],
    // No app screen → Home
    ['/portal/dashboard', '/'],
    ['/landing-pages/dholera', '/'],
    ['/eldeco-7-peaks', '/'],
    ['/emi-calculator', '/'],
    ['/some/unknown/path', '/'],
  ])('%s → %s', (path, route) => {
    expect(mapIncomingLink(web(path))).toBe(route);
  });

  it('accepts the bare domain too', () => {
    expect(mapIncomingLink('https://mypropertyfact.in/ace-hanei')).toBe('/project/ace-hanei');
  });

  it('does not treat "-in-" project slugs as listings unless the city and type are real', () => {
    expect(mapIncomingLink(web('/life-in-harmony'))).toBe('/project/life-in-harmony');
    expect(mapIncomingLink(web('/flats-in-atlantis'))).toBe('/project/flats-in-atlantis');
  });
});

describe('mapIncomingLink — app links', () => {
  it('passes app paths and app-scheme links through', () => {
    expect(mapIncomingLink('/project/ace-hanei')).toBe('/project/ace-hanei');
    expect(mapIncomingLink('mypropertyfact://project/ace-hanei')).toBe(
      'mypropertyfact://project/ace-hanei',
    );
  });

  it('leaves other websites alone', () => {
    expect(mapIncomingLink('https://example.com/ace-hanei')).toBe('https://example.com/ace-hanei');
  });
});

describe('parseListingSlug', () => {
  it('needs a known city', () => {
    expect(parseListingSlug('flats-in-noida')).toEqual({ type: 'flats', city: 'noida' });
    expect(parseListingSlug('flats-in-mars')).toBeNull();
  });
});
