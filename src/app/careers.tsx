import { useTranslation } from 'react-i18next';

import { PlaceholderScreen } from '@/features/shell/PlaceholderScreen';

export default function CareersRoute() {
  const { t } = useTranslation();
  return (
    <PlaceholderScreen
      title={t('screens.careers.title')}
      sprint={5}
      summary={t('screens.careers.summary')}
      icon="briefcase-outline"
    />
  );
}
