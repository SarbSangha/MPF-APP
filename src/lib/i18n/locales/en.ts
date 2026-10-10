/**
 * English strings: the source language. Every other locale must have the same keys
 * (enforced by the `Translation` type in ./hi.ts and the i18n tests).
 *
 * Keys are grouped by feature. Add strings here first, then translate.
 */
export const en = {
  common: {
    appName: 'My Property Fact',
    retry: 'Try again',
    cancel: 'Cancel',
    close: 'Close',
    loading: 'Loading…',
    comingSoon: 'Coming in Sprint {{sprint}}',
  },
  errors: {
    network: 'No internet connection. Check your connection and try again.',
    timeout: 'This is taking too long. Please try again.',
    server: 'Something went wrong on our side. Please try again in a moment.',
    notFound: 'We couldn’t find this page.',
    unexpected: 'Something went wrong. Please try again.',
  },
  price: {
    onRequest: 'Price on Request',
  },
} as const;

/** Same shape as English with any string values, so other locales can differ in wording. */
type DeepStrings<T> = { [K in keyof T]: T[K] extends string ? string : DeepStrings<T[K]> };
export type Translation = DeepStrings<typeof en>;
