import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { LeadInput } from '@/api/leads';

import { mmkvStorage } from './mmkv-storage';

export interface LeadProfile {
  name: string;
  phone: string;
  email: string;
}

/** A lead that couldn't be sent (offline / server error), kept until it goes through. */
export interface PendingLead {
  input: LeadInput;
  savedAt: number;
}

interface LeadState {
  /** Pre-fills the next form. Only saved after a successful submission. */
  profile: LeadProfile | null;
  /** At most one unsent lead per project (key: project slug or "general") */
  pending: Record<string, PendingLead>;
  rememberProfile: (profile: LeadProfile) => void;
  clearProfile: () => void;
  savePending: (key: string, input: LeadInput) => void;
  clearPending: (key: string) => void;
}

/**
 * The user's contact details and unsent leads, on this device only (MMKV). Personal data: never
 * sent to analytics; the user can clear it from the form ("Not you? Clear my details").
 */
export const useLeadStore = create<LeadState>()(
  persist(
    (set) => ({
      profile: null,
      pending: {},
      rememberProfile: (profile) =>
        set({
          profile: {
            name: profile.name.trim(),
            phone: profile.phone.trim(),
            email: profile.email.trim(),
          },
        }),
      clearProfile: () => set({ profile: null }),
      savePending: (key, input) =>
        set((state) => ({ pending: { ...state.pending, [key]: { input, savedAt: Date.now() } } })),
      clearPending: (key) =>
        set((state) => {
          const { [key]: _removed, ...rest } = state.pending;
          return { pending: rest };
        }),
    }),
    { name: 'mpf.leads', storage: createJSONStorage(() => mmkvStorage), version: 1 },
  ),
);

export const pendingKey = (projectSlug?: string) => projectSlug ?? 'general';
