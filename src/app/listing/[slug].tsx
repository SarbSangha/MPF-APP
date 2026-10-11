import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { parseSeoListingSlug } from '@/api/domain/seo-listing';
import { SeoListingScreen } from '@/features/projects/SeoListingScreen';
import { NotFoundScreen } from '@/features/shell/NotFoundScreen';

/** /listing/{website SEO slug}, e.g. /listing/flats-in-noida (website /flats-in-noida). */
export default function SeoListingRoute() {
  const { t } = useTranslation();
  const { slug = '' } = useLocalSearchParams<{ slug?: string }>();
  const page = parseSeoListingSlug(slug);
  if (!page) return <NotFoundScreen message={t('listing.seoNotFound')} />;
  return <SeoListingScreen key={page.slug} page={page} />;
}
