import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { PlaceholderScreen } from '@/features/shell/PlaceholderScreen';

export default function BlogPostRoute() {
  const { t } = useTranslation();
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  return (
    <PlaceholderScreen
      title={t('screens.blogPost.title')}
      subtitle={[slug].filter(Boolean).join(' · ')}
      sprint={4}
      summary={t('screens.blogPost.summary')}
      icon="document-text-outline"
      params={{ slug }}
    />
  );
}
