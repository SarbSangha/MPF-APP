import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import { NOTIFICATION_TOPICS, type NotificationTopic } from '@/stores/settings-store';

import { logger } from './logger';
import { routeFromPushData, topicFromPushData, type PushData } from './push-link';

/**
 * Push notifications on the device (expo-notifications, Expo push service). Features talk to
 * this, never to the SDK. Registration with the backend is src/api/push.
 *
 * Android needs FCM credentials in the build (google-services.json as an EAS file variable,
 * client question 30). Without them `getPushToken` returns null and everything else still works:
 * permission, channels, local notifications and opening the right screen on tap.
 */

/** Android channel per notification kind; the ids are the Settings topics (and the push `topic`). */
export const PUSH_CHANNELS: Record<NotificationTopic, { name: string; description: string }> = {
  newProjects: { name: 'New projects', description: 'New launches in the cities you look at' },
  priceUpdates: { name: 'Price updates', description: 'Price changes on projects you saved' },
  enquiryUpdates: {
    name: 'Enquiry updates',
    description: 'Replies and follow-ups on your enquiries',
  },
  offers: { name: 'Offers', description: 'Offers and events from builders' },
};

export interface PushPermission {
  status: 'granted' | 'denied' | 'undetermined';
  /** false = the system will not ask again: only the phone's Settings can turn it on */
  canAskAgain: boolean;
}

export interface ReceivedNotification {
  id: string;
  title: string;
  body: string;
  /** App route to open */
  route: string;
  topic: NotificationTopic;
  receivedAt: number;
}

let ready = false;

/** Once at start-up: how notifications show while the app is open, and the Android channels. */
export async function setupPush(isTopicEnabled: (topic: NotificationTopic) => boolean) {
  if (ready) return;
  ready = true;
  Notifications.setNotificationHandler({
    handleNotification: (notification) => {
      // A kind the user turned off in Settings is not shown
      const show = isTopicEnabled(topicFromPushData(notification.request.content.data as PushData));
      return Promise.resolve({
        shouldShowBanner: show,
        shouldShowList: show,
        shouldPlaySound: false,
        shouldSetBadge: false,
      });
    },
  });
  if (Platform.OS !== 'android') return;
  try {
    // Channels must exist before Android 13+ will show the permission prompt
    await Promise.all(
      NOTIFICATION_TOPICS.map((topic) =>
        Notifications.setNotificationChannelAsync(topic, {
          name: PUSH_CHANNELS[topic].name,
          description: PUSH_CHANNELS[topic].description,
          importance: Notifications.AndroidImportance.DEFAULT,
        }),
      ),
    );
  } catch (error) {
    logger.warn('[push] could not create channels', error);
  }
}

const toPermission = (result: {
  granted: boolean;
  canAskAgain: boolean;
  status: string;
}): PushPermission => ({
  status: result.granted ? 'granted' : result.status === 'undetermined' ? 'undetermined' : 'denied',
  canAskAgain: result.canAskAgain,
});

export async function getPushPermission(): Promise<PushPermission> {
  try {
    return toPermission(await Notifications.getPermissionsAsync());
  } catch {
    return { status: 'undetermined', canAskAgain: true };
  }
}

/** Shows the system prompt (Android 13+, iOS). Call only at a meaningful moment, never at launch. */
export async function requestPushPermission(): Promise<PushPermission> {
  try {
    return toPermission(await Notifications.requestPermissionsAsync());
  } catch (error) {
    logger.warn('[push] permission request failed', error);
    return { status: 'denied', canAskAgain: false };
  }
}

/** The Expo push token for this device, or null (no permission, no FCM credentials, offline). */
export async function getPushToken(): Promise<string | null> {
  try {
    const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)
      ?.eas?.projectId;
    if (!projectId) return null;
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch (error) {
    logger.debug('[push] no push token (FCM credentials are not in this build yet?)', error);
    return null;
  }
}

function toReceived(notification: Notifications.Notification): ReceivedNotification {
  const { content, identifier } = notification.request;
  const data = content.data as PushData;
  return {
    id: identifier,
    title: content.title ?? '',
    body: content.body ?? '',
    route: routeFromPushData(data),
    topic: topicFromPushData(data),
    receivedAt: notification.date || Date.now(),
  };
}

/** A notification arrived while the app was open. Returns an unsubscribe function. */
export function onNotificationReceived(handler: (item: ReceivedNotification) => void): () => void {
  const subscription = Notifications.addNotificationReceivedListener((notification) =>
    handler(toReceived(notification)),
  );
  return () => subscription.remove();
}

/** The user tapped a notification (app open or in the background). Returns an unsubscribe function. */
export function onNotificationOpened(handler: (item: ReceivedNotification) => void): () => void {
  const subscription = Notifications.addNotificationResponseReceivedListener((response) =>
    handler(toReceived(response.notification)),
  );
  return () => subscription.remove();
}

/** The notification that launched the app from a closed state, if any. */
export function notificationThatOpenedApp(): ReceivedNotification | null {
  try {
    const response = Notifications.getLastNotificationResponse();
    return response ? toReceived(response.notification) : null;
  } catch {
    return null;
  }
}

/** A notification made on the device (testing the tap routing; later, reminders). */
export async function showLocalNotification(message: {
  title: string;
  body: string;
  url: string;
  topic: NotificationTopic;
}): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: message.title,
      body: message.body,
      data: { url: message.url, topic: message.topic },
    },
    trigger: { channelId: message.topic },
  });
}

/** The app's page in the system Settings, to turn notifications back on. */
export const openNotificationSettings = () => Linking.openSettings();
