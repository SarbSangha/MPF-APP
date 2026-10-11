import { useTranslation } from 'react-i18next';

import { PlaceholderScreen } from '@/features/shell/PlaceholderScreen';

export default function ProfileTab() {
  const { t } = useTranslation();
  return (
    <PlaceholderScreen
      title={t('screens.profile.title')}
      sprint="4–5"
      summary={t('screens.profile.summary')}
      icon="person-outline"
      showBack={false}
    />
  );
}
