import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { PlaceholderScreen } from '@/features/shell/PlaceholderScreen';

export default function ListingRoute() {
  const { t } = useTranslation();
  const { type, city } = useLocalSearchParams<{ type?: string; city?: string }>();
  return (
    <PlaceholderScreen
      title={t('screens.listing.title')}
      subtitle={[type, city].filter(Boolean).join(' · ')}
      sprint={2}
      summary={t('screens.listing.summary')}
      icon="list-outline"
      params={{ type, city }}
    />
  );
}
