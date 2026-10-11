import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { PlaceholderScreen } from '@/features/shell/PlaceholderScreen';

export default function CityRoute() {
  const { t } = useTranslation();
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  return (
    <PlaceholderScreen
      title={t('screens.city.title')}
      subtitle={[slug].filter(Boolean).join(' · ')}
      sprint={2}
      summary={t('screens.city.summary')}
      icon="location-outline"
      params={{ slug }}
    />
  );
}
