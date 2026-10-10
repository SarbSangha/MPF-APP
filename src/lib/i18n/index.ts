import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import { en } from './locales/en';
import { hi } from './locales/hi';

export const RESOURCES = {
  en: { translation: en },
  hi: { translation: hi },
} as const;

export type Language = keyof typeof RESOURCES;

/** Languages users can actually get. Hindi joins once translated. */
export const ENABLED_LANGUAGES: readonly Language[] = ['en'];
export const DEFAULT_LANGUAGE: Language = 'en';

/** First enabled language from the device's preference list, else English. */
export function detectLanguage(
  deviceLanguageCodes: readonly (string | null)[] = getLocales().map((l) => l.languageCode),
): Language {
  const match = deviceLanguageCodes.find((code): code is Language =>
    ENABLED_LANGUAGES.includes(code as Language),
  );
  return match ?? DEFAULT_LANGUAGE;
}

/** The app's own i18next instance (not the library-global one). */
export const i18n = createInstance();

let initialised = false;

/** Synchronous init (resources are bundled), so the first render already has strings. */
export function initI18n(language: Language = detectLanguage()) {
  if (initialised) return i18n;
  initialised = true;
  void i18n.use(initReactI18next).init({
    resources: RESOURCES,
    lng: language,
    fallbackLng: DEFAULT_LANGUAGE,
    supportedLngs: Object.keys(RESOURCES),
    interpolation: { escapeValue: false }, // React already escapes
    returnNull: false,
    initAsync: false,
  });
  return i18n;
}
