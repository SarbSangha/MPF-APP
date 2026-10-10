import { z } from 'zod';

const envSchema = z.object({
  appEnv: z.enum(['development', 'staging', 'production']),
  apiUrl: z.url().endsWith('/'),
  imageUrl: z.url().endsWith('/'),
  webUrl: z.url(),
});

export type Env = z.infer<typeof envSchema>;

// EXPO_PUBLIC_* vars must be referenced statically so Expo can inline them at build time.
export const env: Env = envSchema.parse({
  appEnv: process.env.EXPO_PUBLIC_APP_ENV,
  apiUrl: process.env.EXPO_PUBLIC_API_URL,
  imageUrl: process.env.EXPO_PUBLIC_IMAGE_URL,
  webUrl: process.env.EXPO_PUBLIC_WEB_URL,
});
