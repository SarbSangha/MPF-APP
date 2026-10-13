import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { mmkvStorage } from './mmkv-storage';

/** The kinds of notification a user can turn on or off. Each is an Android channel too. */
export const NOTIFICATION_TOPICS = [
  'newProjects',
  'priceUpdates',
  'enquiryUpdates',
  'offers',
] as const;
export type NotificationTopic = (typeof NOTIFICATION_TOPICS)[number];

interface SettingsState {
  /** Which notification kinds the user wants (all on until changed) */
  notifications: Record<NotificationTopic, boolean>;
  /** Anonymous usage statistics; off = no analytics event leaves the app */
  analyticsEnabled: boolean;
  setNotification: (topic: NotificationTopic, enabled: boolean) => void;
  setAnalyticsEnabled: (enabled: boolean) => void;
}

/**
 * Device settings (MMKV). They belong to the phone, not the account, so logout keeps them
 * (listed as "not user data" in the user-data test). The theme choice lives in ThemeProvider.
 */
export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      notifications: { newProjects: true, priceUpdates: true, enquiryUpdates: true, offers: true },
      analyticsEnabled: true,
      setNotification: (topic, enabled) =>
        set((state) => ({ notifications: { ...state.notifications, [topic]: enabled } })),
      setAnalyticsEnabled: (enabled) => set({ analyticsEnabled: enabled }),
    }),
    { name: 'mpf.settings', storage: createJSONStorage(() => mmkvStorage), version: 1 },
  ),
);
