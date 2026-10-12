import { createContext, useContext, useState, type ReactNode } from 'react';
import { createStore, useStore, type StoreApi } from 'zustand';

import type { LocalityOption } from '@/api/domain/city-projects';
import {
  DEFAULT_FILTERS,
  updateFilters,
  type ListingFilters,
  type LockableKey,
} from '@/api/domain/listing';
import type { ProjectSummary } from '@/api/schemas/project';

export interface ListingState {
  filters: ListingFilters;
  /** Filters a screen always starts from (e.g. the Commercial category); "Clear all" returns here */
  base: ListingFilters;
  /** Filters the page fixes (city on city/SEO pages); setFilter ignores them */
  locked: readonly LockableKey[];
  setFilter: <K extends keyof ListingFilters>(key: K, value: ListingFilters[K] | undefined) => void;
  replace: (filters: ListingFilters) => void;
  clear: () => void;
}

export type ListingStore = StoreApi<ListingState>;

/**
 * One store per listing screen (not global): Sprint 2's category, city and SEO pages each keep
 * their own filters while the main listing keeps its own. The screen mirrors it into its URL.
 */
export function createListingStore(
  initial: ListingFilters,
  base: ListingFilters = DEFAULT_FILTERS,
  locked: readonly LockableKey[] = [],
) {
  return createStore<ListingState>()((set) => ({
    filters: initial,
    base,
    locked,
    setFilter: (key, value) =>
      set((state) =>
        (locked as readonly string[]).includes(key)
          ? state
          : { filters: updateFilters(state.filters, key, value) },
      ),
    replace: (filters) => set({ filters }),
    clear: () => set((state) => ({ filters: state.base })),
  }));
}

const ListingStoreContext = createContext<ListingStore | null>(null);

export function ListingStoreProvider({
  initial,
  base,
  locked,
  pool,
  children,
}: {
  initial: ListingFilters;
  base?: ListingFilters;
  locked?: readonly LockableKey[];
  pool?: LocalPool;
  children: ReactNode;
}) {
  const [store] = useState(() => createListingStore(initial, base, locked));
  return (
    <ListingStoreContext.Provider value={store}>
      <LocalPoolContext.Provider value={pool}>{children}</LocalPoolContext.Provider>
    </ListingStoreContext.Provider>
  );
}

/**
 * A page's own project list, for filters the API can't apply (the city page's locality filter,
 * see domain/city-projects.ts). Loaded by the page; may still be pending.
 */
export interface LocalPool {
  /**
   * locality (city pages): the API lists projects; the pool is used only while a locality is
   * selected. all (builder pages): the API has no builder filter, so the pool is the listing.
   */
  mode?: 'locality' | 'all';
  projects: readonly ProjectSummary[];
  localities: readonly LocalityOption[];
  localityOf: (project: ProjectSummary) => string;
  isPending: boolean;
  error: unknown;
  refetch: () => unknown;
}

const LocalPoolContext = createContext<LocalPool | undefined>(undefined);

export function useLocalPool(): LocalPool | undefined {
  return useContext(LocalPoolContext);
}

export function useListing<T>(selector: (state: ListingState) => T): T {
  const store = useContext(ListingStoreContext);
  if (!store) throw new Error('useListing must be used inside <ListingStoreProvider>');
  return useStore(store, selector);
}
