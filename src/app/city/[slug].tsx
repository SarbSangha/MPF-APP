import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { canonicalCitySlug, findCity } from '@/api/domain/cities';
import { CityIntro } from '@/features/cities/CityIntro';
import { useCityPage } from '@/features/cities/useCityPage';
import { ListingOutro } from '@/features/projects/ListingSeo';
import { ProjectListingScreen } from '@/features/projects/ProjectListingScreen';
import { NotFoundScreen } from '@/features/shell/NotFoundScreen';

const LOCKED = ['city'] as const;

/** /city/{slug}: city header and guide, locality chips, and the listing for the city. */
export default function CityRoute() {
  const { t } = useTranslation();
  const { slug = '' } = useLocalSearchParams<{ slug?: string }>();
  const canonical = canonicalCitySlug(slug);
  if (!findCity(canonical)) {
    return <NotFoundScreen message={t('city.notFound')} />;
  }
  return <CityRouteContent key={canonical} slug={canonical} />;
}

function CityRouteContent({ slug }: { slug: string }) {
  const { t } = useTranslation();
  const page = useCityPage(slug);
  return (
    <ProjectListingScreen
      listName={`city_${slug}`}
      title={t('city.title', { city: page.name })}
      preset={{ city: slug }}
      locked={LOCKED}
      pool={page.pool}
      intro={<CityIntro slug={slug} page={page} />}
      outro={<ListingOutro slug={slug} />}
      emptyMessage={t('city.emptyMessage')}
    />
  );
}
