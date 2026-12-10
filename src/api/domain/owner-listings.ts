import type { PropertyListing } from '../schemas/property-listing';

/**
 * Owner / broker listings for buyers: the website's public /properties pages
 * ((home)/properties/transformPublicProperties.js and portal/_utils/propertySlug.js). The rules
 * live here so the app shows them the way the website does.
 * Delete when the API returns a display title, slug and area label.
 */

/** "2 BHK Apartment" when the listing has no title (the public list rows have none) */
export function ownerListingTitle(
  listing: Pick<PropertyListing, 'title' | 'bedrooms' | 'subType'>,
) {
  const title = listing.title?.trim();
  if (title) return title;
  const bedrooms = listing.bedrooms
    ? listing.bedrooms === 1
      ? '1 RK/1 BHK'
      : `${listing.bedrooms} BHK`
    : '';
  return `${bedrooms} ${listing.subType?.trim() || 'Property'}`.trim();
}

/** The website's URL segment: "{title as words}-{id}" (generatePropertySlug) */
export function ownerListingSlug(title: string, id: string): string {
  const words = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return words ? `${words}-${id}` : id;
}

/** The id at the end of a website /properties/{slug}-{id} segment */
export function ownerListingIdFromSlug(segment: string): string | null {
  return /(?:^|-)(\d+)$/.exec(segment.trim())?.[1] ?? null;
}

export type OwnerAreaLabel = 'carpet' | 'builtUp' | 'superBuiltUp' | 'plot';

/** The first area the owner gave, with its kind (the website's order) */
export function ownerListingArea(
  listing: Pick<PropertyListing, 'carpetArea' | 'builtUpArea' | 'superBuiltUpArea' | 'plotArea'>,
): { sqft: number; label: OwnerAreaLabel } | null {
  if (listing.carpetArea) return { sqft: listing.carpetArea, label: 'carpet' };
  if (listing.builtUpArea) return { sqft: listing.builtUpArea, label: 'builtUp' };
  if (listing.superBuiltUpArea) return { sqft: listing.superBuiltUpArea, label: 'superBuiltUp' };
  if (listing.plotArea) return { sqft: listing.plotArea, label: 'plot' };
  return null;
}

export interface OwnerListingFilters {
  /** "Residential" | "Commercial"; empty = all */
  type?: string;
  /** City name as the listing has it */
  city?: string;
  /** Bedrooms; 5 = 5 or more */
  bedrooms?: number;
}

/** The website filters these in the browser; so does the app (155 listings, one request) */
export function filterOwnerListings(
  listings: readonly PropertyListing[],
  { type, city, bedrooms }: OwnerListingFilters,
): PropertyListing[] {
  const sameCity = (value: string | null | undefined) =>
    (value ?? '').trim().toLowerCase() === (city ?? '').trim().toLowerCase();
  return listings.filter(
    (listing) =>
      (!type || listing.listingType === type) &&
      (!city || sameCity(listing.city)) &&
      (!bedrooms || (bedrooms >= 5 ? (listing.bedrooms ?? 0) >= 5 : listing.bedrooms === bedrooms)),
  );
}

/** The cities that have listings, A–Z, each once (cities are typed by owners: trimmed) */
export function ownerListingCities(listings: readonly PropertyListing[]): string[] {
  const seen = new Map<string, string>();
  for (const listing of listings) {
    const name = listing.city?.trim();
    if (name && !seen.has(name.toLowerCase())) seen.set(name.toLowerCase(), name);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

/** Newest first (the website's order) */
export function newestOwnerListings(listings: readonly PropertyListing[]): PropertyListing[] {
  const time = (listing: PropertyListing) => Date.parse(listing.createdAt ?? '') || 0;
  return [...listings].sort((a, b) => time(b) - time(a));
}

/** "1,035 sq ft" */
export const formatSqft = (value: number) => `${Math.round(value).toLocaleString('en-IN')} sq ft`;

export interface OwnerCardLabels {
  bhk: (count: number) => string;
  baths: (count: number) => string;
  priceOnRequest: string;
  /** Who posted it: owner, broker, or unknown */
  by: { OWNER: string; BROKER: string; any: string };
  /** "₹ 89 L" from rupees */
  price: (rupees: number) => string;
  /** Full photo URL from the backend's path */
  photo: (listingId: string, path: string) => string | null;
}

/** A listing as the card shows it (the website's /properties card) */
export function ownerListingCard(listing: PropertyListing, labels: OwnerCardLabels) {
  const area = ownerListingArea(listing);
  const facts = [
    listing.bedrooms ? labels.bhk(listing.bedrooms) : null,
    listing.bathrooms ? labels.baths(listing.bathrooms) : null,
    area ? formatSqft(area.sqft) : null,
    listing.subType?.trim() || null,
  ].filter((fact): fact is string => Boolean(fact));
  const cover = listing.imageUrls[0];
  const lister = listing.listerType?.toUpperCase();
  return {
    title: ownerListingTitle(listing),
    image: cover ? labels.photo(listing.id, cover) : null,
    price: listing.totalPrice ? labels.price(listing.totalPrice) : null,
    priceOnRequest: labels.priceOnRequest,
    place: [listing.locality?.trim(), listing.city?.trim()].filter(Boolean).join(', ') || null,
    facts,
    tag: lister === 'OWNER' || lister === 'BROKER' ? labels.by[lister] : labels.by.any,
  };
}
