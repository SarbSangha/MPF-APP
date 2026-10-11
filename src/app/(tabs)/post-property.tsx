import { useTranslation } from 'react-i18next';

import { PlaceholderScreen } from '@/features/shell/PlaceholderScreen';

export default function PostPropertyTab() {
  const { t } = useTranslation();
  return (
    <PlaceholderScreen
      title={t('screens.postProperty.title')}
      sprint="4–5"
      summary={t('screens.postProperty.summary')}
      icon="add-circle-outline"
      showBack={false}
    />
  );
}
