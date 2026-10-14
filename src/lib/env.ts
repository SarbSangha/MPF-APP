import Constants from 'expo-constants';
import { z } from 'zod';

const envSchema = z.object({
  appEnv: z.enum(['development', 'staging', 'production']),
  apiUrl: z.url().endsWith('/'),
  imageUrl: z.url().endsWith('/'),
  webUrl: z.url(),
  /** Optional until the Sentry project exists; crash reporting stays off without it. */
  sentryDsn: z.url().optional(),
  /** store-preview builds: show another variant's feature scope (src/config/features.ts) */
  releaseScope: z.enum(['development', 'staging', 'production']).optional(),
});

export type Env = z.infer<typeof envSchema>;

// EXPO_PUBLIC_* vars must be referenced statically so Expo can inline them at build time.
export const env: Env = envSchema.parse({
  appEnv: process.env.EXPO_PUBLIC_APP_ENV,
  apiUrl: process.env.EXPO_PUBLIC_API_URL,
  imageUrl: process.env.EXPO_PUBLIC_IMAGE_URL,
  webUrl: process.env.EXPO_PUBLIC_WEB_URL,
  sentryDsn: process.env.EXPO_PUBLIC_SENTRY_DSN || undefined,
  releaseScope: process.env.EXPO_PUBLIC_RELEASE_SCOPE || undefined,
});

/**
 * Staging builds only: the phone numbers (10 digits) that may receive a real lead OTP, from the
 * EAS variable OTP_TEST_NUMBERS via app.config.ts → extra. Empty in every other build.
 */
export function parseOtpTestNumbers(raw: unknown): string[] {
  if (typeof raw !== 'string') return [];
  return raw
    .split(/[,\s]+/)
    .map((value) => value.replace(/\D/g, '').slice(-10))
    .filter((value) => value.length === 10);
}

export const otpTestNumbers: readonly string[] = parseOtpTestNumbers(
  (Constants.expoConfig?.extra as { otpTestNumbers?: unknown } | undefined)?.otpTestNumbers,
);
