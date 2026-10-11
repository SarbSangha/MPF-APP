import { useTranslation } from 'react-i18next';

import { CATEGORY_PRESETS } from '@/api/domain/listing';
import { CATEGORY_HEADINGS } from '@/config/listing-pages';

import { ListingIntro, ListingOutro } from './ListingSeo';
import { ProjectListingScreen } from './ProjectListingScreen';

export const LISTING_CATEGORIES = [
  'all',
  'residential',
  'commercial',
  'new-launches',
  'plots',
] as const;
export type ListingCategory = (typeof LISTING_CATEGORIES)[number];

export function isListingCategory(value: string): value is ListingCategory {
  return (LISTING_CATEGORIES as readonly string[]).includes(value);
}

const KEYS = {
  all: 'all',
  residential: 'residential',
  commercial: 'commercial',
  'new-launches': 'newLaunches',
  plots: 'plots',
} as const satisfies Record<ListingCategory, string>;

/**
 * /projects/{all|residential|commercial|new-launches|plots}: the reusable listing with the
 * category preset, the website's heading and SEO content (listing-page-contents
 * `projects/{category}`), and a category-specific empty state.
 */
export function CategoryListingScreen({ category }: { category: ListingCategory }) {
  const { t } = useTranslation();
  const key = KEYS[category];
  const seoSlug = category === 'all' ? undefined : `projects/${category}`;
  return (
    <ProjectListingScreen
      listName={`projects_${category}`}
      title={t(`listing.titles.${key}`)}
      preset={CATEGORY_PRESETS[category]}
      intro={<ListingIntro slug={seoSlug} heading={CATEGORY_HEADINGS[category]} />}
      outro={<ListingOutro slug={seoSlug} />}
      emptyTitle={t(`listing.empty.${key}`)}
    />
  );
}
