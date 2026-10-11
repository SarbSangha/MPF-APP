import { useTranslation } from 'react-i18next';

import { PlaceholderScreen } from '@/features/shell/PlaceholderScreen';

export default function SearchTab() {
  const { t } = useTranslation();
  return (
    <PlaceholderScreen
      title={t('screens.search.title')}
      sprint={1}
      summary={t('screens.search.summary')}
      icon="search-outline"
      showBack={false}
    />
  );
}
