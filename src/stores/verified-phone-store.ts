import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { mmkvStorage } from './mmkv-storage';

/** Call / WhatsApp: one CRM lead per project and channel a day, however often it's tapped */
export const CONTACT_LEAD_INTERVAL_MS = 24 * 60 * 60 * 1000;

export type ContactChannel = 'call' | 'whatsapp';

interface VerifiedPhoneState {
  /** The number this phone verified with an SMS code (10 digits), or null */
  phone: string | null;
  verifiedAt: number | null;
  /** The welcome screen has been answered (verified, or "Do it later") */
  welcomeDone: boolean;
  /** When a Call / WhatsApp lead was last sent, per "<project slug or general>:<channel>" */
  contactLeads: Record<string, number>;
  setVerified: (phone: string) => void;
  finishWelcome: () => void;
  recordContactLead: (key: string) => void;
  /** "Not you?" / sign out: forget the number and its lead log (the welcome stays answered) */
  forget: () => void;
}

/**
 * The phone number this device verified (launch screen, or before Call / WhatsApp). Until the
 * backend has accounts (backend #2) this is what "logged in" means: the number is remembered on
 * this phone and stands in for a fresh code on later leads. Personal data: on this device only,
 * never sent to analytics; cleared with the rest of the user's data (stores/user-data.ts).
 */
export const useVerifiedPhoneStore = create<VerifiedPhoneState>()(
  persist(
    (set) => ({
      phone: null,
      verifiedAt: null,
      welcomeDone: false,
      contactLeads: {},
      setVerified: (phone) => set({ phone, verifiedAt: Date.now(), welcomeDone: true }),
      finishWelcome: () => set({ welcomeDone: true }),
      recordContactLead: (key) =>
        set((state) => ({ contactLeads: { ...state.contactLeads, [key]: Date.now() } })),
      forget: () => set({ phone: null, verifiedAt: null, contactLeads: {} }),
    }),
    { name: 'mpf.verified-phone', storage: createJSONStorage(() => mmkvStorage), version: 1 },
  ),
);

export const contactLeadKey = (channel: ContactChannel, projectSlug?: string) =>
  `${projectSlug ?? 'general'}:${channel}`;

/** Whether a Call / WhatsApp lead for this key went out within the last day */
export function contactLeadSentRecently(key: string, now: number = Date.now()): boolean {
  const last = useVerifiedPhoneStore.getState().contactLeads[key];
  return last !== undefined && now - last < CONTACT_LEAD_INTERVAL_MS;
}

export const useVerifiedPhone = () => useVerifiedPhoneStore((state) => state.phone);

/**
 * After the verify screen: the Call / WhatsApp it was opened for, run once verified. Not
 * persisted: if the app closes in between, the user simply taps again.
 */
let afterVerify: (() => void) | null = null;
export function setAfterVerify(action: (() => void) | null) {
  afterVerify = action;
}
export function takeAfterVerify(): (() => void) | null {
  const action = afterVerify;
  afterVerify = null;
  return action;
}
