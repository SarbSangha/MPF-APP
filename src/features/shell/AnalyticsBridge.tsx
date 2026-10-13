import { useSegments } from 'expo-router';
import { useEffect } from 'react';

import { analytics } from '@/lib/analytics';
import { useAuthStore } from '@/stores/auth-store';

/** "/project/[slug]" from Expo Router's segments: the route pattern, never the values in it. */
export function screenName(segments: readonly string[]): string {
  const parts = segments.filter((segment) => !(segment.startsWith('(') && segment.endsWith(')')));
  return `/${parts.join('/')}`;
}

/**
 * Screen views and the signed-in account id, once, from the root layout. A screen view carries
 * the route pattern only, so a project slug, a search term or a phone number can never be in it.
 */
export function AnalyticsBridge() {
  const segments = useSegments();
  const name = screenName(segments);
  const userId = useAuthStore((state) => state.user?.id ?? null);

  useEffect(() => {
    analytics.screen(name);
  }, [name]);

  useEffect(() => {
    analytics.setUserId(userId);
  }, [userId]);

  return null;
}
