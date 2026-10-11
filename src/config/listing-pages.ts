/**
 * Page headings the website hard-codes for category listings
 * (my-property-fact/src/app/(home)/projects/[projecttype]/page.js → REDESIGNED_PROJECT_TYPE_PAGES).
 * The admin heading from listing-page-contents (`projects/{category}`) wins when it is set.
 *
 * TODO(backend #15): serve these from listing-page-contents so they're editable without a release.
 */
export const CATEGORY_HEADINGS: Readonly<Record<string, string>> = {
  residential: 'Explore Top Residential Properties in India with Luxury Apartments, & Amenities',
  commercial: 'Explore Premium Commercial Properties in India with Prime Locations & High ROI.',
  'new-launches': 'Explore New Real Estate Projects in India, Top Locations, & Investment Deals.',
};
