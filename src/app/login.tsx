import { useTranslation } from 'react-i18next';

import { PlaceholderScreen } from '@/features/shell/PlaceholderScreen';

export default function LoginRoute() {
  const { t } = useTranslation();
  return (
    <PlaceholderScreen
      title={t('screens.login.title')}
      sprint={4}
      summary={t('screens.login.summary')}
      icon="log-in-outline"
    />
  );
}
