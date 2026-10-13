import type { AuthSessionManager } from '@/api/auth';
import { createSavedService, type SavedService } from '@/api/saved';
import { logger } from '@/lib/logger';
import { appStorage } from '@/lib/storage';

import { useSavedStore } from './saved-store';

/** Set when a change could not reach the account; the next start or login sends it again. */
const DIRTY_KEY = 'mpf.saved-sync-dirty';
const PUSH_DELAY_MS = 800;

let service: SavedService | null = null;
let applyingRemote = false;
let timer: ReturnType<typeof setTimeout> | null = null;
let unsubscribe: (() => void) | null = null;

const savedService = () => (service ??= createSavedService());

/** Tests: use a specific service (null restores the configured one). */
export function setSavedService(next: SavedService | null) {
  service = next;
  if (timer) clearTimeout(timer);
  timer = null;
  appStorage.remove(DIRTY_KEY);
}

export const isSavedSyncEnabled = () => savedService().kind !== 'local';
export const hasUnsyncedSaved = () => Boolean(appStorage.getString(DIRTY_KEY));

/** Sends the phone's list to the account now. Failure keeps the dirty mark for the next try. */
export async function pushSaved(manager: AuthSessionManager): Promise<boolean> {
  if (manager.state.status !== 'signedIn' || !isSavedSyncEnabled()) return false;
  const items = useSavedStore.getState().projects;
  try {
    await manager.withAuth((token) => savedService().replace(token, items));
    appStorage.remove(DIRTY_KEY);
    return true;
  } catch (error) {
    appStorage.set(DIRTY_KEY, '1');
    logger.warn('[saved-sync] not synced yet', error);
    return false;
  }
}

/**
 * At login: the projects saved on the phone (as a guest) are added to the account, and the
 * account's full list becomes the phone's list.
 */
export async function mergeSavedAtLogin(manager: AuthSessionManager): Promise<void> {
  if (!isSavedSyncEnabled()) return;
  const local = useSavedStore.getState().projects;
  try {
    const merged = await manager.withAuth((token) => savedService().merge(token, local));
    applyingRemote = true;
    useSavedStore.setState({ projects: merged });
    applyingRemote = false;
    appStorage.remove(DIRTY_KEY);
  } catch (error) {
    applyingRemote = false;
    // The phone keeps its list; it is sent when the account can be reached
    appStorage.set(DIRTY_KEY, '1');
    logger.warn('[saved-sync] merge failed', error);
  }
}

/**
 * Keeps the account's list in step with the phone while signed in: every save or removal is
 * sent shortly after it happens, and anything that failed earlier is sent at start-up.
 * Signed out (including the clear at logout) nothing is sent.
 */
export function startSavedSync(manager: AuthSessionManager) {
  unsubscribe?.();
  unsubscribe = useSavedStore.subscribe((state, previous) => {
    if (applyingRemote || state.projects === previous.projects) return;
    if (manager.state.status !== 'signedIn' || !isSavedSyncEnabled()) return;
    appStorage.set(DIRTY_KEY, '1');
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      void pushSaved(manager);
    }, PUSH_DELAY_MS);
  });
  if (hasUnsyncedSaved()) void pushSaved(manager);
}
