import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { PlaceholderScreen } from '@/features/shell/PlaceholderScreen';

export default function ProjectsCategoryRoute() {
  const { t } = useTranslation();
  const { category } = useLocalSearchParams<{ category?: string }>();
  return (
    <PlaceholderScreen
      title={t('screens.projects.title')}
      subtitle={[category].filter(Boolean).join(' · ')}
      sprint={2}
      summary={t('screens.projects.summary')}
      icon="grid-outline"
      params={{ category }}
    />
  );
}
