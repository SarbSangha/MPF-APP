import type { Translation } from './en';

/**
 * Hindi. Not enabled yet: ENABLED_LANGUAGES in ../index.ts lists English only.
 * The `Translation` type makes the compiler list every key still to translate; the English
 * placeholders below are replaced when a translator delivers the Hindi copy.
 *
 * TODO(i18n): translate and add 'hi' to ENABLED_LANGUAGES.
 */
export const hi: Translation = {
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
};
