/** A saved project as the account keeps it: enough to list it offline, plus when it was saved. */
export interface SavedItem {
  slug: string;
  name: string;
  /** Full image URL */
  image: string | null;
  locality: string | null;
  price: string | null;
  savedAt: number;
}

/**
 * Saved projects on the account. The device list stays the source for the UI; this keeps the
 * account's copy in step with it. Implementations: "local" (no account copy: guests, and today's
 * behaviour), "mock" (development/staging) and "api" (backend #5).
 */
export interface SavedService {
  readonly kind: 'local' | 'mock' | 'api';
  /** At login: add the phone's saves to the account and return the account's full list. */
  merge(accessToken: string, local: SavedItem[]): Promise<SavedItem[]>;
  /** After a change on the phone: make the account's list equal to this one. */
  replace(accessToken: string, items: SavedItem[]): Promise<void>;
}

/**
 * Union of both lists, one entry per project. When a project is in both, the more recently saved
 * entry wins. Newest first.
 */
export function mergeSaved(
  account: readonly SavedItem[],
  local: readonly SavedItem[],
): SavedItem[] {
  const bySlug = new Map<string, SavedItem>();
  for (const item of [...account, ...local]) {
    const existing = bySlug.get(item.slug);
    if (!existing || item.savedAt > existing.savedAt) bySlug.set(item.slug, item);
  }
  return [...bySlug.values()].sort((a, b) => b.savedAt - a.savedAt);
}
