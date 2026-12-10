import { Redirect } from 'expo-router';

import { FEATURES } from '@/config/features';
import { OwnerProfileScreen } from '@/features/profile/OwnerProfileScreen';

/** The owner / broker profile (the website portal's Profile page) */
export default function OwnerProfileRoute() {
  if (!FEATURES.accounts) return <Redirect href="/" />;
  return <OwnerProfileScreen />;
}
