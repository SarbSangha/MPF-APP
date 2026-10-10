/** Development-only logging. Production builds log nothing (crashes go to Sentry). */
export const logger = {
  debug(...args: unknown[]) {
    // eslint-disable-next-line no-console -- the single sanctioned debug sink
    if (__DEV__) console.log(...args);
  },
  warn(...args: unknown[]) {
    if (__DEV__) console.warn(...args);
  },
};
