import type { NotificationTopic } from '@/stores/settings-store';

import { mapIncomingLink } from './deep-links';

/**
 * What a push notification carries in `data` (the contract for the backend and for the Expo push
 * tool): where to go when tapped, and which kind of notification it is.
 *
 *   { "url": "https://www.mypropertyfact.in/ace-hanei", "topic": "newProjects" }
 *   { "url": "/my-enquiries", "topic": "enquiryUpdates" }
 */
export interface PushData {
  url?: unknown;
  link?: unknown;
  topic?: unknown;
}

const TOPICS: readonly NotificationTopic[] = [
  'newProjects',
  'priceUpdates',
  'enquiryUpdates',
  'offers',
];

/** App screens a notification may open directly (anything else must be a website URL). */
const APP_PATH =
  /^\/(project|city|blog|builder|projects|listing|my-enquiries|saved|post-property|notifications)(\/|$|\?)/;

/**
 * The app route a notification opens, through the same map as website links (project, city,
 * blog post, listing pages…). Unknown or unsafe targets open the notifications list instead, so
 * a tap never lands on a broken screen or leaves the app.
 */
export function routeFromPushData(data: PushData | null | undefined): string {
  const raw =
    typeof data?.url === 'string' ? data.url : typeof data?.link === 'string' ? data.link : '';
  const target = raw.trim();
  if (!target) return '/notifications';
  if (target.startsWith('/')) {
    return APP_PATH.test(target) && !target.startsWith('//') ? target : '/notifications';
  }
  if (/^https:\/\/(www\.)?mypropertyfact\.in(\/|$)/i.test(target)) {
    return mapIncomingLink(target);
  }
  return '/notifications';
}

/** The notification's kind, or the default when the payload has none or an unknown one. */
export function topicFromPushData(data: PushData | null | undefined): NotificationTopic {
  return TOPICS.includes(data?.topic as NotificationTopic)
    ? (data?.topic as NotificationTopic)
    : 'newProjects';
}
