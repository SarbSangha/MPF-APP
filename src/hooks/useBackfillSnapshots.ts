import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { isApiError } from '@/api/errors';
import { projectQueries } from '@/api/queries';
import { needsDetails, snapshotFromDetail } from '@/stores/project-snapshot';
import { useRecentViewedStore } from '@/stores/recent-viewed-store';
import { useSavedStore } from '@/stores/saved-store';

/**
 * Saved and recently viewed projects stored before builder and status were kept (Dec 2026) get
 * them from the project's detail: the cached one when there is one, otherwise one GET each, one at
 * a time. Runs once per screen mount; a project that fails (offline) is tried again next time,
 * one the site no longer has is marked as having none.
 */
export function useBackfillSnapshots() {
  const queryClient = useQueryClient();

  useEffect(() => {
    let cancelled = false;
    const slugs = [
      ...new Set(
        [...useRecentViewedStore.getState().projects, ...useSavedStore.getState().projects]
          .filter(needsDetails)
          .map((project) => project.slug),
      ),
    ];
    if (!slugs.length) return;

    void (async () => {
      for (const slug of slugs) {
        if (cancelled) return;
        try {
          const detail = await queryClient.fetchQuery(projectQueries.detail(slug));
          const snapshot = snapshotFromDetail(detail);
          useRecentViewedStore.getState().refresh(snapshot);
          useSavedStore.getState().refresh(snapshot);
        } catch (error) {
          // Removed from the site: stop asking. Offline or failing: try again next time.
          if (isApiError(error) && error.kind === 'not-found') {
            for (const store of [useRecentViewedStore, useSavedStore]) {
              const stored = store.getState().projects.find((p) => p.slug === slug);
              if (stored) store.getState().refresh({ ...stored, builder: null, status: null });
            }
          }
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [queryClient]);
}
