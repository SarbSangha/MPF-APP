import { createContext, useContext, useState, type ReactNode } from 'react';
import { createStore, useStore, type StoreApi } from 'zustand';

import { DEFAULT_FILTERS, updateFilters, type ListingFilters } from '@/api/domain/listing';

export interface ListingState {
  filters: ListingFilters;
  /** Filters a screen always starts from (e.g. the Commercial category); "Clear all" returns here */
  base: ListingFilters;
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
) {
  return createStore<ListingState>()((set) => ({
    filters: initial,
    base,
    setFilter: (key, value) =>
      set((state) => ({ filters: updateFilters(state.filters, key, value) })),
    replace: (filters) => set({ filters }),
    clear: () => set((state) => ({ filters: state.base })),
  }));
}

const ListingStoreContext = createContext<ListingStore | null>(null);

export function ListingStoreProvider({
  initial,
  base,
  children,
}: {
  initial: ListingFilters;
  base?: ListingFilters;
  children: ReactNode;
}) {
  const [store] = useState(() => createListingStore(initial, base));
  return <ListingStoreContext.Provider value={store}>{children}</ListingStoreContext.Provider>;
}

export function useListing<T>(selector: (state: ListingState) => T): T {
  const store = useContext(ListingStoreContext);
  if (!store) throw new Error('useListing must be used inside <ListingStoreProvider>');
  return useStore(store, selector);
}
