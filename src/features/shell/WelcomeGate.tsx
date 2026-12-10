import { router, useRootNavigationState } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Linking } from 'react-native';

import { useVerifiedPhoneStore } from '@/stores/verified-phone-store';

/**
 * Whether the app was opened to show something (a website or app link to a project, listing…),
 * as opposed to from the home screen icon. Development-client launch URLs don't count.
 */
export function opensContent(url: string | null | undefined): boolean {
  if (!url || url.includes('expo-development-client')) return false;
  const rest = url.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');
  // https://mypropertyfact.in/x → "/x"; mypropertyfact://project/x → "project/x"
  const path = /^https?:/i.test(url) ? rest.replace(/^[^/]*/, '') : rest;
  return path.replace(/[?#].*$/, '').replace(/^\/+|\/+$/g, '') !== '';
}

/**
 * First launch: opens the welcome screen (phone login or "Do it later") once, unless the number
 * is already verified or the app was opened from a link (that content comes first).
 */
export function WelcomeGate() {
  const navigationReady = Boolean(useRootNavigationState()?.key);
  const checked = useRef(false);

  useEffect(() => {
    if (!navigationReady || checked.current) return;
    checked.current = true;
    const { welcomeDone, phone } = useVerifiedPhoneStore.getState();
    if (welcomeDone || phone) return;
    void Linking.getInitialURL().then((url) => {
      if (!opensContent(url)) router.push('/welcome');
    });
  }, [navigationReady]);

  return null;
}
