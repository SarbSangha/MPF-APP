import { Platform } from 'react-native';
import { FEATURES } from '@/config/features';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { createPushRegistrationService, type PushRegistrationService } from '@/api/push';
import { logger } from '@/lib/logger';
import {
  getPushPermission,
  getPushToken,
  requestPushPermission,
  type PushPermission,
  type ReceivedNotification,
} from '@/lib/push';

import { mmkvStorage } from './mmkv-storage';
import { NOTIFICATION_TOPICS, useSettingsStore } from './settings-store';

interface PushState {
  /** Notifications received or opened on this phone, newest first */
  inbox: ReceivedNotification[];
  /** The app's own "want updates?" question was shown (it is asked once) */
  promptSeen: boolean;
  /** A save or an enquiry just happened: the moment to ask */
  promptRequested: boolean;
  /** The token last registered, so it can be removed */
  registeredToken: string | null;
  addToInbox: (item: ReceivedNotification) => void;
  clearInbox: () => void;
}

const MAX_INBOX = 50;

/**
 * Push state on the phone (MMKV). The inbox is user data (cleared on logout); the rest belongs
 * to the device.
 */
export const usePushStore = create<PushState>()(
  persist(
    (set) => ({
      inbox: [],
      promptSeen: false,
      promptRequested: false,
      registeredToken: null,
      addToInbox: (item) =>
        set((state) => ({
          inbox: [item, ...state.inbox.filter((existing) => existing.id !== item.id)].slice(
            0,
            MAX_INBOX,
          ),
        })),
      clearInbox: () => set({ inbox: [] }),
    }),
    {
      name: 'mpf.push',
      storage: createJSONStorage(() => mmkvStorage),
      version: 1,
      partialize: ({ inbox, promptSeen, registeredToken }) => ({
        inbox,
        promptSeen,
        registeredToken,
      }),
    },
  ),
);

let service: PushRegistrationService | null = null;
const registrationService = () => (service ??= createPushRegistrationService());

/** Tests: use a specific service (null restores the configured one). */
export function setPushRegistrationService(next: PushRegistrationService | null) {
  service = next;
}

/**
 * A meaningful moment happened (a project was saved, an enquiry was sent). If the user has never
 * been asked and the system has not decided yet, the app's own question is shown; the system
 * prompt only follows a "yes". Never called at launch.
 */
export async function suggestPushPermission(): Promise<void> {
  if (!FEATURES.push) return;
  if (usePushStore.getState().promptSeen) return;
  const permission = await getPushPermission();
  if (permission.status === 'undetermined') usePushStore.setState({ promptRequested: true });
}

/** The user answered the app's question. Yes → system prompt, then register. */
export async function answerPushPrompt(
  accepted: boolean,
  userId: string | null,
): Promise<PushPermission | null> {
  usePushStore.setState({ promptSeen: true, promptRequested: false });
  if (!accepted) return null;
  const permission = await requestPushPermission();
  if (permission.status === 'granted') await registerForPush(userId);
  return permission;
}

/**
 * Registers this device (or refreshes its registration) when notifications are allowed: at
 * start-up, after permission is granted, when the account changes and when the Settings
 * preferences change. Without a token (no FCM credentials yet) nothing is registered.
 */
export async function registerForPush(userId: string | null): Promise<boolean> {
  if (!FEATURES.push) return false;
  try {
    if ((await getPushPermission()).status !== 'granted') return false;
    const token = await getPushToken();
    if (!token) return false;
    const enabled = useSettingsStore.getState().notifications;
    await registrationService().register({
      token,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
      userId,
      topics: NOTIFICATION_TOPICS.filter((topic) => enabled[topic]),
    });
    usePushStore.setState({ registeredToken: token });
    return true;
  } catch (error) {
    logger.warn('[push] registration failed', error);
    return false;
  }
}

/** Removes this device's registration (logout, account deletion). */
export async function unregisterFromPush(): Promise<void> {
  const token = usePushStore.getState().registeredToken;
  if (!token) return;
  try {
    await registrationService().unregister(token);
    usePushStore.setState({ registeredToken: null });
  } catch (error) {
    logger.warn('[push] unregister failed', error);
  }
}
