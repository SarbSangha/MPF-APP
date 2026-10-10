import { createMMKV } from 'react-native-mmkv';

/** Small app preferences (selected city, recent searches, …). Not for secrets. */
export const appStorage = createMMKV({ id: 'mpf.app' });

/** Persisted TanStack Query cache. Separate instance so it can be cleared on its own. */
export const queryCacheStorage = createMMKV({ id: 'mpf.query-cache' });
