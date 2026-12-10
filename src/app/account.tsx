import { router } from 'expo-router';

import { ProfileScreen } from '@/features/profile/ProfileScreen';

/** The full profile (builds with accounts), opened from the Menu's account card */
export default function AccountRoute() {
  return (
    <ProfileScreen
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/profile'))}
    />
  );
}
