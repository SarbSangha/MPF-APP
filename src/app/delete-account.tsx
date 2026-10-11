import { useTranslation } from 'react-i18next';

import { PlaceholderScreen } from '@/features/shell/PlaceholderScreen';

export default function DeleteAccountRoute() {
  const { t } = useTranslation();
  return (
    <PlaceholderScreen
      title={t('screens.deleteAccount.title')}
      sprint={5}
      summary={t('screens.deleteAccount.summary')}
      icon="trash-outline"
    />
  );
}
