import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { EMPTY_LISTING, type ListingForm, type ListingStep } from '@/api/domain/post-property';

import { mmkvStorage } from './mmkv-storage';

export interface ListingDraft {
  form: ListingForm;
  /** The step to resume at */
  step: ListingStep;
  updatedAt: number;
}

interface ListingDraftState {
  draft: ListingDraft | null;
  /** Saved after every step (and when the form is left) */
  save: (form: ListingForm, step: ListingStep) => void;
  discard: () => void;
}

/**
 * The property being posted, kept on the phone (MMKV) so it can be resumed later: every field,
 * the photos' local file URIs and the step reached. One draft at a time. User data: cleared on
 * logout, on account deletion and after a successful submission.
 */
export const useListingDraftStore = create<ListingDraftState>()(
  persist(
    (set) => ({
      draft: null,
      save: (form, step) => set({ draft: { form, step, updatedAt: Date.now() } }),
      discard: () => set({ draft: null }),
    }),
    {
      name: 'mpf.listing-draft',
      storage: createJSONStorage(() => mmkvStorage),
      version: 1,
      // A draft saved by an older build may miss newer fields
      merge: (persisted, current) => {
        const stored = (persisted as Partial<ListingDraftState> | undefined)?.draft;
        return {
          ...current,
          draft: stored ? { ...stored, form: { ...EMPTY_LISTING, ...stored.form } } : null,
        };
      },
    },
  ),
);
