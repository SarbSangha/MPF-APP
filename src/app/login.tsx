import { useLocalSearchParams } from 'expo-router';

import { LoginScreen } from '@/features/auth/LoginScreen';

/** /login?next=/post-property — `next` must be an app route (starts with "/") */
export default function LoginRoute() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  return <LoginScreen next={next?.startsWith('/') && !next.startsWith('//') ? next : undefined} />;
}
