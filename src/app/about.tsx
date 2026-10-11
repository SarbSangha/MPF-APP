import { useTranslation } from 'react-i18next';

import { PlaceholderScreen } from '@/features/shell/PlaceholderScreen';

export default function AboutRoute() {
  const { t } = useTranslation();
  return (
    <PlaceholderScreen
      title={t('screens.about.title')}
      sprint={5}
      summary={t('screens.about.summary')}
      icon="information-circle-outline"
    />
  );
}
