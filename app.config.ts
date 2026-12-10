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

/**
 * Android permissions removed from the manifest (the stores ask why an app requests each one).
 * The app never records audio. Post Property (on in production since 4 Dec 2026) needs only the
 * camera: the gallery is Android's system photo picker, which needs no permission, so production
 * leaves out the broad photo / storage permissions (Google Play asks apps to justify them).
 * Notifications (push) stay out of production while push is hidden (src/config/features.ts; a
 * test keeps the two in step). Remove entries here when a feature is switched on in production.
 */
export const BLOCKED_PERMISSIONS = {
  always: ['android.permission.RECORD_AUDIO'],
  /** Only the development build's debug overlay uses it */
  release: ['android.permission.SYSTEM_ALERT_WINDOW'],
  /** Post Property's camera ("Take photo") */
  postProperty: ['android.permission.CAMERA'],
  /** Broad media access: never needed with the system photo picker */
  media: [
    'android.permission.READ_EXTERNAL_STORAGE',
    'android.permission.WRITE_EXTERNAL_STORAGE',
    'android.permission.READ_MEDIA_IMAGES',
    'android.permission.READ_MEDIA_VIDEO',
    'android.permission.READ_MEDIA_VISUAL_USER_SELECTED',
  ],
  push: ['android.permission.POST_NOTIFICATIONS'],
} as const;

/** Production scope (same as FEATURES_BY_ENV.production in src/config/features.ts) */
export const PRODUCTION_SCOPE = { postProperty: true, push: false } as const;

export function blockedPermissions(appEnv: AppEnv): string[] {
  const on = appEnv === 'production' ? PRODUCTION_SCOPE : { postProperty: true, push: true };
  return [
    ...BLOCKED_PERMISSIONS.always,
    ...(appEnv === 'development' ? [] : BLOCKED_PERMISSIONS.release),
    ...(appEnv === 'production' ? BLOCKED_PERMISSIONS.media : []),
    ...(on.postProperty ? [] : BLOCKED_PERMISSIONS.postProperty),
    ...(on.push ? [] : BLOCKED_PERMISSIONS.push),
  ];
}

const BRAND_GREEN = '#0D5834';
/** The dark theme's background (src/theme/colors.ts), for the dark splash */
const DARK_BACKGROUND = '#0B0F0E';
const APP_ID = `in.mypropertyfact.app${VARIANT.idSuffix}`;

/**
 * Website links that open the app (Android App Links / iOS Universal Links). The app maps each
 * URL to a screen in src/lib/deep-links.ts. Verification needs files on the website — see
 * docs/deep-links.md (assetlinks.json, apple-app-site-association).
 */
// Both hosts (www 301-redirects to the bare domain). Same list as src/config/web.ts (a test checks)
export const WEB_HOSTS = ['mypropertyfact.in', 'www.mypropertyfact.in'];

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: `My Property Fact${VARIANT.nameSuffix}`,
  slug: 'my-property-fact',
  // Personal Expo account for now; transfer the project to the team account when ready.
  owner: 'sarbjeet1',
  version: '1.0.0',
  orientation: 'portrait',
  // Icons and splash are generated from assets/images/logo-source.png by
  // scripts/generate-app-icons.sh (gold symbol on Heritage green).
  icon: './assets/images/icon.png',
  scheme: `mypropertyfact${VARIANT.schemeSuffix}`,
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: APP_ID,
    supportsTablet: true,
    associatedDomains: WEB_HOSTS.map((host) => `applinks:${host}`),
    // Only the system's own encryption (HTTPS, Keychain): exempt from export documentation, so
    // App Store Connect / TestFlight don't stop each upload to ask
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    package: APP_ID,
    adaptiveIcon: {
      backgroundColor: BRAND_GREEN,
      foregroundImage: './assets/images/android-icon-foreground.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    blockedPermissions: blockedPermissions(APP_ENV),
    intentFilters: [
      {
        action: 'VIEW',
        // Verified App Links: open without the "open with" chooser once assetlinks.json is live
        autoVerify: true,
        data: WEB_HOSTS.map((host) => ({ scheme: 'https', host })),
        category: ['BROWSABLE', 'DEFAULT'],
      },
    ],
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
        // The image is a padded square (the symbol is its middle 55 %)
        imageWidth: 200,
        dark: {
          backgroundColor: DARK_BACKGROUND,
          image: './assets/images/splash-icon.png',
        },
      },
    ],
    // Inter is embedded in the native app (no runtime font loading: ~0.6 s off cold start).
    // On Android the file name is the family name, matching src/theme/tokens.ts fontFamily.
    [
      'expo-font',
      {
        fonts: [
          './assets/fonts/Inter-Regular.ttf',
          './assets/fonts/Inter-Medium.ttf',
          './assets/fonts/Inter-SemiBold.ttf',
          './assets/fonts/Inter-Bold.ttf',
        ],
      },
    ],
    'expo-secure-store',
    // Push. Permission is asked in the app at a meaningful moment, never at launch.
    // FCM credentials live in EAS (google-services.json as a file variable), never in the repo.
    ['expo-notifications', { icon: './assets/images/notification-icon.png', color: BRAND_GREEN }],
    // Post Property photos. The gallery uses the system photo picker (no permission); the camera
    // asks when "Take photo" is tapped. No video or audio is recorded.
    [
      'expo-image-picker',
      {
        photosPermission:
          'My Property Fact uses the photos you choose to show your property in your listing.',
        cameraPermission:
          'My Property Fact uses the camera to take photos of the property you are listing.',
        microphonePermission: false,
      },
    ],
    'expo-localization',
    // MPF social videos (src/config/social.ts). Playback only while the player is open: no
    // background playback or picture-in-picture, so no foreground service or extra permission.
    ['expo-video', { supportsBackgroundPlayback: false, supportsPictureInPicture: false }],
    ...sentryPlugin,
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    appEnv: APP_ENV,
    // Staging only: the numbers allowed a real lead OTP (comma-separated). Personal data: it comes
    // from the EAS "preview" environment (sensitive variable), never from the repo
    otpTestNumbers: APP_ENV === 'staging' ? (process.env.OTP_TEST_NUMBERS ?? '') : '',
    eas: { projectId: 'a30ea3d2-081d-4028-982d-6dcfe2129dea' },
  },
});
