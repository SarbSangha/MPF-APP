import list from '../../__fixtures__/public-properties.json';
import detail from '../../__fixtures__/public-property-detail.json';
import { propertyListingSchema, type PropertyListing } from '../../schemas/property-listing';
import {
  filterOwnerListings,
  formatSqft,
  newestOwnerListings,
  ownerListingArea,
  ownerListingCard,
  ownerListingCities,
  ownerListingIdFromSlug,
  ownerListingSlug,
  ownerListingTitle,
  type OwnerCardLabels,
} from '../owner-listings';

const rows = list.properties.map((row) => propertyListingSchema.parse(row));
const full = propertyListingSchema.parse(detail.property);
const make = (patch: Partial<PropertyListing>) => ({ ...full, ...patch });

describe('owner listings (the website’s /properties)', () => {
  it('titles: the listing’s own, else "{n} BHK {sub-type}" like the website', () => {
    expect(ownerListingTitle(full)).toBe('2 BHK Apartment in Noida Extenshion  Greater Noida');
    expect(ownerListingTitle({ title: null, bedrooms: 3, subType: 'Villa' })).toBe('3 BHK Villa');
    expect(ownerListingTitle({ title: '', bedrooms: 1, subType: 'Studio' })).toBe(
      '1 RK/1 BHK Studio',
    );
    expect(ownerListingTitle({ title: null, bedrooms: null, subType: 'Office' })).toBe('Office');
    expect(ownerListingTitle({ title: null, bedrooms: null, subType: null })).toBe('Property');
  });

  it('slugs: the website’s generatePropertySlug, and the id back from a link', () => {
    expect(ownerListingSlug('2 BHK Apartment in Noida Extenshion  Greater Noida', '177')).toBe(
      '2-bhk-apartment-in-noida-extenshion-greater-noida-177',
    );
    expect(ownerListingSlug('', '9')).toBe('9');
    expect(ownerListingIdFromSlug('2-bhk-apartment-in-noida-177')).toBe('177');
    expect(ownerListingIdFromSlug('177')).toBe('177');
    expect(ownerListingIdFromSlug('no-id')).toBeNull();
  });

  it('area: carpet, then built-up, super built-up, plot', () => {
    expect(ownerListingArea(full)).toEqual({ sqft: 1035, label: 'carpet' });
    expect(
      ownerListingArea(
        make({ carpetArea: null, builtUpArea: null, superBuiltUpArea: null, plotArea: 2000 }),
      ),
    ).toEqual({ sqft: 2000, label: 'plot' });
    expect(
      ownerListingArea(make({ carpetArea: null, builtUpArea: null, superBuiltUpArea: null })),
    ).toBeNull();
    expect(formatSqft(12345.6)).toBe('12,346 sq ft');
  });

  it('filters by type, city (any case, trimmed) and BHK (5 = 5 or more); cities A–Z once', () => {
    const listings = [
      make({ id: '1', listingType: 'Residential', city: 'Noida ', bedrooms: 2 }),
      make({ id: '2', listingType: 'Commercial', city: 'noida', bedrooms: null }),
      make({ id: '3', listingType: 'Residential', city: 'Gurugram', bedrooms: 6 }),
    ];
    const ids = (filters: Parameters<typeof filterOwnerListings>[1]) =>
      filterOwnerListings(listings, filters).map((listing) => listing.id);
    expect(ids({})).toEqual(['1', '2', '3']);
    expect(ids({ type: 'Commercial' })).toEqual(['2']);
    expect(ids({ city: 'NOIDA' })).toEqual(['1', '2']);
    expect(ids({ bedrooms: 5 })).toEqual(['3']);
    expect(ids({ bedrooms: 2, city: 'Noida' })).toEqual(['1']);
    expect(ownerListingCities(listings)).toEqual(['Gurugram', 'Noida']);
  });

  it('newest first', () => {
    const older = make({ id: 'old', createdAt: '2025-01-01T00:00:00' });
    expect(newestOwnerListings([older, full]).map((listing) => listing.id)).toEqual(['177', 'old']);
  });

  it('the card: price, title, place, facts, who posted it', () => {
    const labels: OwnerCardLabels = {
      bhk: (n) => `${n} BHK`,
      baths: (n) => `${n} baths`,
      priceOnRequest: 'Price on Request',
      by: { OWNER: 'By owner', BROKER: 'By broker', any: 'Verified listing' },
      price: (rupees) => `₹${rupees}`,
      photo: (id, path) => `https://img/${id}/${path.split('/').pop()}`,
    };
    expect(ownerListingCard(full, labels)).toEqual({
      title: '2 BHK Apartment in Noida Extenshion  Greater Noida',
      image: 'https://img/177/1789723371256_0.jpeg',
      price: '₹8900000',
      priceOnRequest: 'Price on Request',
      place: 'Noida Extenshion, Greater Noida',
      facts: ['2 BHK', '2 baths', '1,035 sq ft', 'Apartment'],
      tag: 'By broker',
    });
    // The public list rows: no title and no lister type
    const row = ownerListingCard(rows[0]!, labels);
    expect(row.title).toBe('2 BHK Apartment');
    expect(row.tag).toBe('Verified listing');
    expect(ownerListingCard(make({ totalPrice: null, imageUrls: [] }), labels)).toMatchObject({
      price: null,
      image: null,
    });
  });
});
