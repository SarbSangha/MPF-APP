import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { LeadKind, LeadPurpose } from '@/api/leads';

import { mmkvStorage } from './mmkv-storage';

/** One enquiry that was sent from this phone. No contact details: only what it was about. */
export interface SentEnquiry {
  id: string;
  kind: LeadKind;
  projectSlug: string | null;
  projectName: string | null;
  purpose: LeadPurpose | null;
  /** Floor plan type, from "Get price" */
  plan: string | null;
  sentAt: number;
}

interface EnquiryState {
  /** Newest first */
  sent: SentEnquiry[];
  add: (enquiry: Omit<SentEnquiry, 'id'>) => void;
  clear: () => void;
}

const MAX_KEPT = 100;

/**
 * "My enquiries": what this phone has sent (MMKV). Enquiries that could not be sent yet live in
 * the lead store's `pending` and show as "Waiting to send". User data: cleared on logout and
 * account deletion (src/stores/user-data.ts).
 */
export const useEnquiryStore = create<EnquiryState>()(
  persist(
    (set) => ({
      sent: [],
      add: (enquiry) =>
        set((state) => ({
          sent: [{ ...enquiry, id: `${enquiry.sentAt}-${state.sent.length}` }, ...state.sent].slice(
            0,
            MAX_KEPT,
          ),
        })),
      clear: () => set({ sent: [] }),
    }),
    { name: 'mpf.enquiries', storage: createJSONStorage(() => mmkvStorage), version: 1 },
  ),
);
