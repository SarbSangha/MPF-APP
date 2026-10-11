/**
 * Home configuration copied from the website's code (it isn't in the API yet).
 * Source: my-property-fact/src/app/_global_components/masterFunction.jsx and HomePage.jsx.
 *
 * TODO(backend #15): serve all of this from an app config endpoint, so marketing can change
 * Home without an app release.
 */
export { TOP_DEVELOPERS, type TopDeveloper } from './top-developers.generated';

/** Sales line shown on the website header and contact page. */
export const SALES_PHONE = {
  /** For tel: and WhatsApp links */
  e164: '+918920024793',
  /** For display */
  display: '+91 89200 24793',
} as const;

export const TOP_PICKS = {
  /** Pinned Top Picks, in the order the website's spotlight shows them (TOP_PICKS_PROJECT_SLUGS) */
  pinnedSlugs: ['eldeco-7-peaks-residences', 'exotica-132'],
  /** Fallback when no pinned project resolves: one builder featured per period (TOP_PICKS_BUILDERS) */
  rotationBuilders: ['saya-homes', 'eldeco', 'm3m', 'smartworld', 'ghd-infra'],
  /** TOP_PICKS_PERIOD_MS: the featured builder changes every 4 days */
  periodMs: 4 * 24 * 60 * 60 * 1000,
} as const;
