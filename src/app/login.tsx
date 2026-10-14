import { Redirect, useLocalSearchParams } from 'expo-router';

import { FEATURES } from '@/config/features';
import { LoginScreen } from '@/features/auth/LoginScreen';

/** /login?next=/post-property — `next` must be an app route (starts with "/") */
export default function LoginRoute() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  // Not in this build's scope (src/config/features.ts): links land on Home
  if (!FEATURES.accounts) return <Redirect href="/" />;
  return <LoginScreen next={next?.startsWith('/') && !next.startsWith('//') ? next : undefined} />;
}
