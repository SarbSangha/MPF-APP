import { useTranslation } from 'react-i18next';

import { PlaceholderScreen } from '@/features/shell/PlaceholderScreen';

export default function NotificationsRoute() {
  const { t } = useTranslation();
  return (
    <PlaceholderScreen
      title={t('screens.notifications.title')}
      sprint={5}
      summary={t('screens.notifications.summary')}
      icon="notifications-outline"
    />
  );
}
