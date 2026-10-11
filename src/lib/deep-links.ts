import { canonicalCitySlug, findCity } from '@/api/domain/cities';

/**
 * Maps an incoming link to an app route. Handles:
 *   - website URLs (https://www.mypropertyfact.in/…) opened via Android App Links / iOS Universal
 *     Links, with the website's URL structure (see docs/deep-links.md for the full table);
 *   - the app's own scheme (mypropertyfact://…, mypropertyfact-dev://…), passed through.
 *
 * Pure function, used by src/app/+native-intent.tsx. Unknown website paths open Home rather
 * than an error screen.
 */

const WEB_HOSTS = new Set(['www.mypropertyfact.in', 'mypropertyfact.in']);

/** Website sections that have no app screen; links to them open Home. */
const NO_APP_SCREEN = [
  'portal',
  'admin',
  'api',
  'landing-pages',
  'detail',
  'properties',
  'web-story',
  'locate-score',
  'market-analysis',
  'property-rate-and-trend',
  'clients-speak',
  'emi-calculator',
  'home-loan-calculator',
];

const STATIC_PAGES: Record<string, string> = {
  'about-us': '/about',
  'contact-us': '/contact',
  'privacy-policy': '/privacy',
  'join-our-team': '/careers',
  account: '/profile',
  blog: '/blog',
  projects: '/projects/all',
  builder: '/',
  city: '/',
};

/** Listing-page prefixes before "-in-{city}" (website lib/listingProjectsViewConfig.js). */
const LISTING_WORDS =
  /(^|-)(new-projects|apartments|flats|commercial-property|offices-and-shop|bhk|rk|studio|villa|plots?|shops?|office|kiosk|food-court|restaurant|showroom|sco-plots|floors?)(-|$)/;

/** e.g. "flats-in-noida" → { type: "flats", city: "noida" } when the city is known. */
export function parseListingSlug(slug: string): { type: string; city: string } | null {
  const match = /^(.+)-in-([a-z0-9-]+)$/.exec(slug);
  if (!match) return null;
  const [, type, city] = match as unknown as [string, string, string];
  if (!findCity(city) || !LISTING_WORDS.test(type)) return null;
  return { type, city: canonicalCitySlug(city) };
}

function mapWebPath(pathname: string): string {
  const segments = pathname
    .split('/')
    .map((segment) => decodeURIComponent(segment).trim().toLowerCase())
    .filter(Boolean);

  const [first, second] = segments;
  if (!first) return '/';
  if (NO_APP_SCREEN.includes(first) || first.startsWith('eldeco')) return '/';

  if (second) {
    switch (first) {
      case 'builder':
        return `/builder/${second}`;
      case 'city':
        return `/city/${canonicalCitySlug(second)}`;
      case 'blog':
        return `/blog/${second}`;
      case 'projects':
        return `/projects/${second}`;
      default:
        return '/';
    }
  }

  const page = STATIC_PAGES[first];
  if (page) return page;

  const listing = parseListingSlug(first);
  if (listing) return `/listing/${listing.type}/${listing.city}`;

  // Every other single segment on the website is a project page (/ace-hanei)
  return `/project/${first}`;
}

/** scheme, host, path. Parsed by hand: React Native's URL polyfill lacks some getters. */
const URL_PARTS = /^([a-z][a-z0-9+.-]*):\/\/([^/?#]*)([^?#]*)/i;

export function mapIncomingLink(link: string): string {
  const parts = URL_PARTS.exec(link);
  if (!parts) {
    // Already an app path such as "/project/ace-hanei"
    return link.startsWith('/') ? link : `/${link}`;
  }

  const [, scheme = '', host = '', pathname = ''] = parts;
  if (/^https?$/i.test(scheme) && WEB_HOSTS.has(host.toLowerCase())) {
    return mapWebPath(pathname);
  }
  // App scheme links (mypropertyfact://project/x) are already app routes
  return link;
}
