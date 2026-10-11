import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { PlaceholderScreen } from '@/features/shell/PlaceholderScreen';

export default function BuilderRoute() {
  const { t } = useTranslation();
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  return (
    <PlaceholderScreen
      title={t('screens.builder.title')}
      subtitle={[slug].filter(Boolean).join(' · ')}
      sprint={3}
      summary={t('screens.builder.summary')}
      icon="construct-outline"
      params={{ slug }}
    />
  );
}
