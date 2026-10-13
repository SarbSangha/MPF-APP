import { Image } from 'expo-image';

import { logger } from './logger';
import { queryCacheStorage } from './storage';

/**
 * Clears what the app has downloaded and kept: cached photos (memory and disk) and the saved
 * copy of server data. Nothing the user created (saved projects, drafts, account) is touched.
 * The caller also clears the in-memory query cache (queryClient.clear()).
 */
export async function clearDownloadedData(): Promise<void> {
  queryCacheStorage.clearAll();
  try {
    await Promise.all([Image.clearMemoryCache(), Image.clearDiskCache()]);
  } catch (error) {
    logger.warn('[cache] could not clear the image cache', error);
  }
}
