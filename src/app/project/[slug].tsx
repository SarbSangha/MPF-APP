import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { PlaceholderScreen } from '@/features/shell/PlaceholderScreen';

export default function ProjectRoute() {
  const { t } = useTranslation();
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  return (
    <PlaceholderScreen
      title={t('screens.project.title')}
      subtitle={[slug].filter(Boolean).join(' · ')}
      sprint="2–3"
      summary={t('screens.project.summary')}
      icon="business-outline"
      params={{ slug }}
    />
  );
}
