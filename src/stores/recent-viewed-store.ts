import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { mmkvStorage } from './mmkv-storage';
import type { ProjectSnapshot } from './project-snapshot';

export const MAX_RECENTLY_VIEWED = 20;

export interface ViewedProject extends ProjectSnapshot {
  viewedAt: number;
}

interface RecentViewedState {
  /** Most recent first, at most MAX_RECENTLY_VIEWED */
  projects: ViewedProject[];
  add: (project: ProjectSnapshot) => void;
  clear: () => void;
  /** Updates a stored project's details in place (keeps its place in the list and its date) */
  refresh: (project: ProjectSnapshot) => void;
}

/** The last 20 projects opened, on this device only. */
export const useRecentViewedStore = create<RecentViewedState>()(
  persist(
    (set) => ({
      projects: [],
      add: (project) =>
        set((state) => ({
          projects: [
            { ...project, viewedAt: Date.now() },
            ...state.projects.filter((p) => p.slug !== project.slug),
          ].slice(0, MAX_RECENTLY_VIEWED),
        })),
      clear: () => set({ projects: [] }),
      refresh: (project) =>
        set((state) => ({
          projects: state.projects.map((p) =>
            p.slug === project.slug ? { ...p, ...project, viewedAt: p.viewedAt } : p,
          ),
        })),
    }),
    { name: 'mpf.recently-viewed', storage: createJSONStorage(() => mmkvStorage), version: 1 },
  ),
);
