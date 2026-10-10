import { detectLanguage, initI18n, RESOURCES } from '../i18n';
import { en } from '../i18n/locales/en';

function keyPaths(value: object, prefix = ''): string[] {
  return Object.entries(value).flatMap(([key, child]) =>
    typeof child === 'string' ? [`${prefix}${key}`] : keyPaths(child, `${prefix}${key}.`),
  );
}

describe('i18n', () => {
  it('falls back to English for unsupported or missing device languages', () => {
    expect(detectLanguage(['fr', 'de'])).toBe('en');
    expect(detectLanguage([null])).toBe('en');
    expect(detectLanguage([])).toBe('en');
  });

  it('does not pick Hindi until it is enabled', () => {
    expect(detectLanguage(['hi', 'en'])).toBe('en');
  });

  it('every locale has exactly the English keys', () => {
    const english = keyPaths(en).sort();
    for (const [language, { translation }] of Object.entries(RESOURCES)) {
      expect({ language, keys: keyPaths(translation).sort() }).toEqual({ language, keys: english });
    }
  });

  it('translates and interpolates', () => {
    const i18n = initI18n('en');
    expect(i18n.t('errors.network')).toBe(en.errors.network);
    expect(i18n.t('common.comingSoon', { sprint: 2 })).toBe('Coming in Sprint 2');
  });
});
