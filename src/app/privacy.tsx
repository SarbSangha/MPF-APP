import { useTranslation } from 'react-i18next';

import { PlaceholderScreen } from '@/features/shell/PlaceholderScreen';

export default function PrivacyRoute() {
  const { t } = useTranslation();
  return (
    <PlaceholderScreen
      title={t('screens.privacy.title')}
      sprint={5}
      summary={t('screens.privacy.summary')}
      icon="shield-checkmark-outline"
    />
  );
}
