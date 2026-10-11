import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import { canonicalCitySlug, findCity } from '@/api/domain/cities';
import { appStorage } from '@/lib/storage';

/** Zustand persistence backed by MMKV (synchronous, so the city is known on first render). */
const mmkvStorage: StateStorage = {
  getItem: (name) => appStorage.getString(name) ?? null,
  setItem: (name, value) => appStorage.set(name, value),
  removeItem: (name) => {
    appStorage.remove(name);
  },
};

interface CityState {
  /** Canonical city slug the user chose (Home header, default search filter), or null */
  citySlug: string | null;
  setCity: (slug: string | null) => void;
}

/**
 * The user's city: chosen once, remembered, changeable from the Home header
 * (docs/design/principles.md → Patterns). Unknown slugs are ignored.
 */
export const useCityStore = create<CityState>()(
  persist(
    (set) => ({
      citySlug: null,
      setCity: (slug) => {
        if (slug === null) return set({ citySlug: null });
        const city = findCity(slug);
        if (city) set({ citySlug: canonicalCitySlug(city.slug) });
      },
    }),
    { name: 'mpf.city', storage: createJSONStorage(() => mmkvStorage), version: 1 },
  ),
);
