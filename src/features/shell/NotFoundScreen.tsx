import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { EmptyState, Header, Screen } from '@/components/ui';

/** Unknown routes and links to things that don't exist (unknown city, SEO page, project). */
export function NotFoundScreen({ title, message }: { title?: string; message?: string }) {
  const { t } = useTranslation();
  return (
    <Screen
      header={
        <Header
          title={title ?? t('screens.notFound.title')}
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
      }
    >
      <EmptyState
        icon="help-circle-outline"
        title={title ?? t('screens.notFound.title')}
        message={message ?? t('screens.notFound.summary')}
        actionLabel={t('tabs.home')}
        onAction={() => router.replace('/')}
      />
    </Screen>
  );
}
