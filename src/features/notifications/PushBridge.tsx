import { router, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { ConfirmSheet, type ConfirmSheetHandle } from '@/components/ui';
import { analytics } from '@/lib/analytics';
import {
  notificationThatOpenedApp,
  onNotificationOpened,
  onNotificationReceived,
  setupPush,
  type ReceivedNotification,
} from '@/lib/push';
import { useAuthStore } from '@/stores/auth-store';
import { answerPushPrompt, registerForPush, usePushStore } from '@/stores/push-sync';
import { useSettingsStore } from '@/stores/settings-store';

/**
 * Connects push to the app, once, from the root layout:
 * - sets up channels and how notifications show while the app is open;
 * - a tapped notification opens its screen (also the one that launched the app);
 * - received notifications are kept for the Notifications screen;
 * - the device is registered at start-up and again when the account or the Settings
 *   preferences change;
 * - shows the app's own "want updates?" question when a save or an enquiry asked for it.
 */
export function PushBridge() {
  const { t } = useTranslation();
  const status = useAuthStore((state) => state.status);
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const topics = useSettingsStore((state) => state.notifications);
  const promptRequested = usePushStore((state) => state.promptRequested);
  const sheet = useRef<ConfirmSheetHandle>(null);
  const handledLaunch = useRef(false);
  const wasSignedIn = useRef(false);

  useEffect(() => {
    void setupPush((topic) => useSettingsStore.getState().notifications[topic]);
    const open = (item: ReceivedNotification) => {
      usePushStore.getState().addToInbox(item);
      analytics.track({ name: 'notification_open', params: { topic: item.topic } });
      router.push(item.route as Href);
    };
    const stopReceived = onNotificationReceived((item) => usePushStore.getState().addToInbox(item));
    const stopOpened = onNotificationOpened(open);
    if (!handledLaunch.current) {
      handledLaunch.current = true;
      const launch = notificationThatOpenedApp();
      // After the first screen is up, so the notification's screen opens on top of it
      if (launch) setTimeout(() => open(launch), 0);
    }
    return () => {
      stopReceived();
      stopOpened();
    };
  }, []);

  // Start-up (once the session is known), sign-in, and a change of preferences
  useEffect(() => {
    if (status === 'loading') return;
    // Logout just removed this device's registration (auth-store): don't put it straight back
    if (status === 'signedOut' && wasSignedIn.current) {
      wasSignedIn.current = false;
      return;
    }
    if (status === 'signedIn') wasSignedIn.current = true;
    void registerForPush(userId);
  }, [status, userId, topics]);

  useEffect(() => {
    if (promptRequested) sheet.current?.open();
  }, [promptRequested]);

  return (
    <ConfirmSheet
      ref={sheet}
      title={t('push.promptTitle')}
      message={t('push.promptMessage')}
      confirmLabel={t('push.promptAllow')}
      cancelLabel={t('push.promptLater')}
      onConfirm={() => void answerPushPrompt(true, userId)}
      onCancel={() => void answerPushPrompt(false, userId)}
      testIDPrefix="push-prompt"
    />
  );
}
