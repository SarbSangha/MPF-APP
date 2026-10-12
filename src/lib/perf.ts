/**
 * Opt-in performance marks for docs/performance.md. Off unless the bundle is built with
 * EXPO_PUBLIC_PERF_MARKS=1; then each mark is logged once per name+key to logcat as
 * "[perf] name key epochMs" and compared with adb/logcat timestamps.
 */
const ENABLED = process.env.EXPO_PUBLIC_PERF_MARKS === '1';
const seen = new Set<string>();

export const perf = {
  mark(name: string, key = '') {
    if (!ENABLED) return;
    const id = `${name}:${key}`;
    if (seen.has(id)) return;
    seen.add(id);
    // eslint-disable-next-line no-console -- measurement output, opt-in only
    console.log(`[perf] ${name} ${key} ${Date.now()}`);
  },
  /** Allow a name+key to be marked again (e.g. each time a project is opened) */
  reset(name: string, key = '') {
    seen.delete(`${name}:${key}`);
  },
};
