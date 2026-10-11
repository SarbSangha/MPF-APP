import { useTranslation } from 'react-i18next';

import { PlaceholderScreen } from '@/features/shell/PlaceholderScreen';

export default function BlogRoute() {
  const { t } = useTranslation();
  return (
    <PlaceholderScreen
      title={t('screens.blog.title')}
      sprint={4}
      summary={t('screens.blog.summary')}
      icon="newspaper-outline"
    />
  );
}
