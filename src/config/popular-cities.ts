/**
 * Popular cities: NCR first, then the largest markets. Search shows them as shortcut chips when
 * the box is empty; the filters sheet lists them before "Show all cities".
 *
 * TODO(backend): the website has no "popular" flag on cities; if city/all ever gets one (or the
 * light cities endpoint, backend #1), take the list from there.
 */
export const POPULAR_CITY_SLUGS = [
  'noida',
  'gurugram',
  'greater-noida',
  'noida-extension',
  'ghaziabad',
  'delhi',
  'faridabad',
  'mumbai',
  'pune',
  'bangalore',
] as const;
