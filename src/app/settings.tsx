import { useTranslation } from 'react-i18next';

import { PlaceholderScreen } from '@/features/shell/PlaceholderScreen';

export default function SettingsRoute() {
  const { t } = useTranslation();
  return (
    <PlaceholderScreen
      title={t('screens.settings.title')}
      sprint={5}
      summary={t('screens.settings.summary')}
      icon="settings-outline"
    />
  );
}
