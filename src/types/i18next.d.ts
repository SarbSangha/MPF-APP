import 'i18next';

import type { en } from '@/lib/i18n/locales/en';

// Type-checked translation keys: t('errors.network') compiles, t('errors.typo') does not.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: typeof en };
  }
}
