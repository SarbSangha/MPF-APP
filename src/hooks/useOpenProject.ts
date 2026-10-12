import { useQueryClient } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useCallback } from 'react';

import { projectQueries } from '@/api/queries';
import { perf } from '@/lib/perf';

/**
 * Opens a project's detail screen and starts loading its data on the press, so the request runs
 * during the screen transition instead of after it.
 */
export function useOpenProject() {
  const queryClient = useQueryClient();
  return useCallback(
    (slug: string) => {
      perf.reset('project_open', slug);
      perf.reset('project_content', slug);
      perf.mark('project_open', slug);
      void queryClient.prefetchQuery(projectQueries.detail(slug));
      router.push(`/project/${slug}` as Href);
    },
    [queryClient],
  );
}
