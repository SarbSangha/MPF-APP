import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { mmkvStorage } from './mmkv-storage';

export const MAX_RECENT_SEARCHES = 10;

interface RecentSearchState {
  /** Most recent first */
  terms: string[];
  add: (term: string) => void;
  remove: (term: string) => void;
  clear: () => void;
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The last 10 searches, on this device only (MMKV). */
export const useRecentSearchStore = create<RecentSearchState>()(
  persist(
    (set) => ({
      terms: [],
      add: (term) => {
        const clean = term.replace(/\s+/g, ' ').trim();
        if (clean.length < 2) return;
        set((state) => ({
          terms: [clean, ...state.terms.filter((existing) => !same(existing, clean))].slice(
            0,
            MAX_RECENT_SEARCHES,
          ),
        }));
      },
      remove: (term) => set((state) => ({ terms: state.terms.filter((t) => !same(t, term)) })),
      clear: () => set({ terms: [] }),
    }),
    { name: 'mpf.recent-searches', storage: createJSONStorage(() => mmkvStorage), version: 1 },
  ),
);
