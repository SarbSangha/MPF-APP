import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * One config, three app variants. APP_ENV is set per EAS build profile (eas.json)
 * and in .env.local for local development. Each variant has its own app ID so
 * development, staging and production can be installed side by side.
 */
type AppEnv = 'development' | 'staging' | 'production';

const APP_ENV: AppEnv = (() => {
  const raw = process.env.APP_ENV ?? 'development';
  if (raw === 'development' || raw === 'staging' || raw === 'production') return raw;
  throw new Error(`Invalid APP_ENV "${raw}". Use development, staging or production.`);
})();

const VARIANT = {
  development: { nameSuffix: ' (Dev)', idSuffix: '.dev', schemeSuffix: '-dev' },
  staging: { nameSuffix: ' (Staging)', idSuffix: '.staging', schemeSuffix: '-staging' },
  production: { nameSuffix: '', idSuffix: '', schemeSuffix: '' },
}[APP_ENV];

/**
 * Sentry source-map upload at build time. Only added once the Sentry project exists:
 * set SENTRY_ORG and SENTRY_PROJECT (and SENTRY_AUTH_TOKEN as an EAS secret).
 */
const sentryPlugin: [string, Record<string, string>][] =
  process.env.SENTRY_ORG && process.env.SENTRY_PROJECT
    ? [
        [
          '@sentry/react-native/expo',
          { organization: process.env.SENTRY_ORG, project: process.env.SENTRY_PROJECT },
        ],
      ]
    : [];

const BRAND_GREEN = '#0D5834';
const APP_ID = `in.mypropertyfact.app${VARIANT.idSuffix}`;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: `My Property Fact${VARIANT.nameSuffix}`,
  slug: 'my-property-fact',
  owner: process.env.EXPO_OWNER, // TODO(sprint-0): set once the company Expo account exists
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png', // TODO(design): replace Expo placeholder icons
  scheme: `mypropertyfact${VARIANT.schemeSuffix}`,
  userInterfaceStyle: 'automatic',
  ios: {
    icon: './assets/expo.icon',
    bundleIdentifier: APP_ID,
    supportsTablet: true,
  },
  android: {
    package: APP_ID,
    adaptiveIcon: {
      backgroundColor: BRAND_GREEN,
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    output: 'static',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        backgroundColor: BRAND_GREEN,
        image: './assets/images/splash-icon.png',
        imageWidth: 76,
      },
    ],
    'expo-secure-store',
    'expo-localization',
    ...sentryPlugin,
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    appEnv: APP_ENV,
    eas: { projectId: process.env.EAS_PROJECT_ID }, // TODO(sprint-0): set after `eas init`
  },
});
