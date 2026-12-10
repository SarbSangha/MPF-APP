import { canonicalCitySlug, findCity } from '@/api/domain/cities';
import { ownerListingIdFromSlug } from '@/api/domain/owner-listings';
import { parseSeoListingSlug } from '@/api/domain/seo-listing';
import { WEB_HOSTS as HOSTS } from '@/config/web';

/**
 * Maps an incoming link to an app route. Handles:
 *   - website URLs (https://www.mypropertyfact.in/…) opened via Android App Links / iOS Universal
 *     Links, with the website's URL structure (see docs/deep-links.md for the full table);
 *   - the app's own scheme (mypropertyfact://…, mypropertyfact-dev://…), passed through.
 *
 * Pure function, used by src/app/+native-intent.tsx. Unknown website paths open Home rather
 * than an error screen.
 */

const WEB_HOSTS = new Set<string>(HOSTS);

/** Website sections that have no app screen; links to them open Home. */
const NO_APP_SCREEN = [
  'portal',
  'admin',
  'api',
  'landing-pages',
  'detail',
  'web-story',
  'market-analysis',
  'property-rate-and-trend',
  'clients-speak',
];

const STATIC_PAGES: Record<string, string> = {
  'about-us': '/about',
  'contact-us': '/contact',
  'privacy-policy': '/privacy',
  'join-our-team': '/careers',
  'emi-calculator': '/calculator',
  'home-loan-calculator': '/calculator?tab=eligibility',
  'locate-score': '/locate-score',
  account: '/profile',
  blog: '/blog',
  projects: '/projects/all',
  builder: '/builders',
  city: '/',
};

/** "{words}-in-{known city}" where the words are listing words (BHK, flats, commercial…). */
const LISTING_WORDS =
  /(^|-)(\d+-?bhk|bhk|rk|studio|flats?|apartments?|new-projects|commercial(-property)?|offices?|shops?|plots?|villas?|kiosks?|food-courts?|restaurants?|showrooms?|sco|sq\.ft)(-|$)/;

function looksLikeListing(slug: string): boolean {
  const index = slug.lastIndexOf('-in-');
  if (index <= 0) return false;
  return Boolean(findCity(slug.slice(index + 4))) && LISTING_WORDS.test(slug.slice(0, index));
}

function mapWebPath(pathname: string): string {
  const segments = pathname
    .split('/')
    .map((segment) => decodeURIComponent(segment).trim().toLowerCase())
    .filter(Boolean);

  const [first, second] = segments;
  if (!first) return '/';
  if (NO_APP_SCREEN.includes(first) || first.startsWith('eldeco')) return '/';
  // Owner / broker listings: /properties and /properties/{title}-{id}
  if (first === 'properties') {
    const id = second ? ownerListingIdFromSlug(second) : null;
    return id ? `/properties/${id}` : '/properties';
  }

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

  const listing = parseSeoListingSlug(first);
  if (listing) return `/listing/${listing.slug}`;
  // Looks like a listing for a real city but isn't a website page (404 there, e.g.
  // /3-bhk-flats-in-noida): the listing route shows the not-found screen
  if (looksLikeListing(first)) return `/listing/${first}`;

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
