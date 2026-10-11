import { router, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Linking } from 'react-native';

import { mapIncomingLink } from './deep-links';
import { logger } from './logger';

const WEBSITE = /^https?:\/\/(www\.)?mypropertyfact\.in(\/|$|\?|#)/i;

/**
 * Opens a link from content (rich text, banners): mypropertyfact.in pages open the matching app
 * screen through the deep-link map; other web pages open in the in-app browser; tel:, mailto:
 * and WhatsApp hand over to the system.
 */
export async function openLink(href: string): Promise<void> {
  try {
    if (WEBSITE.test(href)) {
      router.push(mapIncomingLink(href) as Href);
      return;
    }
    if (/^https?:\/\//i.test(href) && !/^https?:\/\/(wa\.me|api\.whatsapp\.com)\//i.test(href)) {
      await WebBrowser.openBrowserAsync(href);
      return;
    }
    await Linking.openURL(href);
  } catch (error) {
    logger.warn('[links] could not open', href, error);
  }
}

/** tel: and WhatsApp hand-offs. Resolves false when nothing can handle the link. */
export async function openExternal(url: string): Promise<boolean> {
  try {
    await Linking.openURL(url);
    return true;
  } catch (error) {
    logger.warn('[links] could not open', url, error);
    return false;
  }
}
