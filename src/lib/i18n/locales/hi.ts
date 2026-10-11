import { en, type Translation } from './en';

/**
 * Hindi. Not enabled yet: ENABLED_LANGUAGES in ../index.ts lists English only, so users never
 * see this. Until a translator delivers the Hindi copy it mirrors English.
 *
 * TODO(i18n): replace with a full translation (same keys, enforced by `Translation`), then add
 * 'hi' to ENABLED_LANGUAGES.
 */
export const hi: Translation = en;
