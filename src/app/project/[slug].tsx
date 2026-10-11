import { useLocalSearchParams } from 'expo-router';

import { ProjectDetailScreen } from '@/features/project-detail/ProjectDetailScreen';

/** /project/{slug} (website /{slug}). */
export default function ProjectRoute() {
  const { slug = '' } = useLocalSearchParams<{ slug?: string }>();
  return <ProjectDetailScreen key={slug} slug={slug} />;
}
