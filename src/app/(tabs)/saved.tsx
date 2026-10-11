import { useTranslation } from 'react-i18next';

import { PlaceholderScreen } from '@/features/shell/PlaceholderScreen';

export default function SavedTab() {
  const { t } = useTranslation();
  return (
    <PlaceholderScreen
      title={t('screens.saved.title')}
      sprint={4}
      summary={t('screens.saved.summary')}
      icon="heart-outline"
      showBack={false}
    />
  );
}
