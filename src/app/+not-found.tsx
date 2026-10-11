import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { EmptyState, Header, Screen } from '@/components/ui';

export default function NotFound() {
  const { t } = useTranslation();
  return (
    <Screen header={<Header title={t('screens.notFound.title')} />}>
      <EmptyState
        icon="help-circle-outline"
        title={t('screens.notFound.title')}
        message={t('screens.notFound.summary')}
        actionLabel={t('tabs.home')}
        onAction={() => router.replace('/')}
      />
    </Screen>
  );
}
