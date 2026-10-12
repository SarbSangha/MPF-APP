import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { BuilderIntro } from '@/features/builders/BuilderIntro';
import { useBuilderPage } from '@/features/builders/useBuilderPage';
import { ProjectListingScreen } from '@/features/projects/ProjectListingScreen';
import { NotFoundScreen } from '@/features/shell/NotFoundScreen';

/** /builder/{slug}: builder header and description, and the builder's projects with filters. */
export default function BuilderRoute() {
  const { slug = '' } = useLocalSearchParams<{ slug?: string }>();
  return <BuilderRouteContent key={slug} slug={slug} />;
}

function BuilderRouteContent({ slug }: { slug: string }) {
  const { t } = useTranslation();
  const page = useBuilderPage(slug);
  if (page.notFound) return <NotFoundScreen message={t('builders.notFound')} />;
  return (
    <ProjectListingScreen
      listName={`builder_${slug}`}
      title={page.builder?.builderName.trim() ?? t('builders.titleOne')}
      pool={page.pool}
      intro={<BuilderIntro slug={slug} page={page} />}
      emptyTitle={t('builders.emptyProjects')}
      emptyMessage={t('builders.emptyProjectsMessage')}
    />
  );
}
