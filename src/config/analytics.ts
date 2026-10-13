/**
 * Analytics provider.
 *
 * "debug": events are logged in development and kept in memory; nothing leaves the phone.
 * "firebase": Firebase Analytics (GA4), once the client's Firebase project exists (client
 * question 30) and @react-native-firebase is added to a build. The website reports to GA4
 * `G-QCFJENDW3M`; the app's streams should live in the same property.
 *
 * TODO(client question 30): switch to "firebase" and register the provider in
 * src/features/shell/AnalyticsBridge.tsx.
 */
export type AnalyticsProviderKind = 'debug' | 'firebase';

export const ANALYTICS = {
  provider: 'debug' as AnalyticsProviderKind,
} as const;
