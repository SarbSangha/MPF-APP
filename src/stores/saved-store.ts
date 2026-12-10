import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { mmkvStorage } from './mmkv-storage';
import type { ProjectSnapshot } from './project-snapshot';

export interface SavedProject extends ProjectSnapshot {
  savedAt: number;
}

interface SavedState {
  /** Most recently saved first */
  projects: SavedProject[];
  /** Saves or removes; returns true when the project is now saved */
  toggle: (project: ProjectSnapshot) => boolean;
  remove: (slug: string) => void;
  clear: () => void;
  /** Updates a stored project's details in place (keeps its place in the list and its date) */
  refresh: (project: ProjectSnapshot) => void;
}

/**
 * Saved projects (the heart), on this device only. Sprint 4 syncs them to the account after OTP
 * login; until then they live in MMKV.
 */
export const useSavedStore = create<SavedState>()(
  persist(
    (set, get) => ({
      projects: [],
      toggle: (project) => {
        const saved = get().projects.some((p) => p.slug === project.slug);
        set((state) => ({
          projects: saved
            ? state.projects.filter((p) => p.slug !== project.slug)
            : [{ ...project, savedAt: Date.now() }, ...state.projects],
        }));
        return !saved;
      },
      remove: (slug) =>
        set((state) => ({ projects: state.projects.filter((p) => p.slug !== slug) })),
      clear: () => set({ projects: [] }),
      refresh: (project) =>
        set((state) => ({
          projects: state.projects.map((p) =>
            p.slug === project.slug ? { ...p, ...project, savedAt: p.savedAt } : p,
          ),
        })),
    }),
    { name: 'mpf.saved-projects', storage: createJSONStorage(() => mmkvStorage), version: 1 },
  ),
);

export const useIsSaved = (slug: string) =>
  useSavedStore((state) => state.projects.some((p) => p.slug === slug));
