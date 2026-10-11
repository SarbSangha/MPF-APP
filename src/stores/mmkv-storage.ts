import type { StateStorage } from 'zustand/middleware';

import { appStorage } from '@/lib/storage';

/** Zustand persistence backed by MMKV (synchronous, so state is ready on first render). */
export const mmkvStorage: StateStorage = {
  getItem: (name) => appStorage.getString(name) ?? null,
  setItem: (name, value) => appStorage.set(name, value),
  removeItem: (name) => {
    appStorage.remove(name);
  },
};
