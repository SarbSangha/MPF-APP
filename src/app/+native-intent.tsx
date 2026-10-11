import type { NativeIntent } from 'expo-router';

import { mapIncomingLink } from '@/lib/deep-links';

/**
 * Every link that opens the app passes through here first: mypropertyfact.in URLs (App Links /
 * Universal Links) are rewritten to app routes; app-scheme links pass through.
 * Never throws: a bad link opens Home instead of crashing. See docs/deep-links.md.
 */
export const redirectSystemPath: NativeIntent['redirectSystemPath'] = ({ path }) => {
  try {
    return mapIncomingLink(path);
  } catch {
    return '/';
  }
};
