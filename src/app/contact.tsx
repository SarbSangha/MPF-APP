import { useTranslation } from 'react-i18next';

import { PlaceholderScreen } from '@/features/shell/PlaceholderScreen';

export default function ContactRoute() {
  const { t } = useTranslation();
  return (
    <PlaceholderScreen
      title={t('screens.contact.title')}
      sprint={5}
      summary={t('screens.contact.summary')}
      icon="call-outline"
    />
  );
}
