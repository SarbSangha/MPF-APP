import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { CATEGORY_PRESETS } from '@/api/domain/listing';
import { ProjectListingScreen } from '@/features/projects/ProjectListingScreen';

const TITLE_KEYS = {
  all: 'listing.titles.all',
  residential: 'listing.titles.residential',
  commercial: 'listing.titles.commercial',
  'new-launches': 'listing.titles.newLaunches',
  plots: 'listing.titles.plots',
} as const;

/** /projects/all · residential · commercial · new-launches · plots, plus filters in the query. */
export default function ProjectsCategoryRoute() {
  const { t } = useTranslation();
  const { category = 'all' } = useLocalSearchParams<{ category?: string }>();
  const known = category in CATEGORY_PRESETS ? (category as keyof typeof TITLE_KEYS) : 'all';
  return <ProjectListingScreen key={known} category={known} title={t(TITLE_KEYS[known])} />;
}
