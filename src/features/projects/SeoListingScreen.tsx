import type { SeoListingPage } from '@/api/domain/seo-listing';

import { ListingIntro, ListingOutro } from './ListingSeo';
import { ProjectListingScreen } from './ProjectListingScreen';

const LOCKED = ['city'] as const;

/**
 * City × type SEO pages (/flats-in-noida, /3-bhk-in-noida, …): the reusable listing locked to
 * the city with the page's preset, the title, admin intro/SEO copy and FAQs for the slug.
 */
export function SeoListingScreen({ page }: { page: SeoListingPage }) {
  return (
    <ProjectListingScreen
      listName={`seo_${page.slug}`}
      title={page.title}
      preset={{ ...page.preset, city: page.city }}
      locked={LOCKED}
      intro={<ListingIntro slug={page.slug} />}
      outro={<ListingOutro slug={page.slug} />}
    />
  );
}
