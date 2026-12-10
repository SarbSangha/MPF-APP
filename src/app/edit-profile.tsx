import { Redirect } from 'expo-router';
import { AUTH } from '@/config/auth';
import { FEATURES } from '@/config/features';
import { EditProfileScreen } from '@/features/profile/EditProfileScreen';

export default function EditProfileRoute() {
  // Not in this build's scope (src/config/features.ts): links land on Home
  if (!FEATURES.accounts) return <Redirect href="/" />;
  // Real owner / broker accounts are edited on the website (no app endpoint yet)
  if (AUTH.service !== 'mock') return <Redirect href="/account" />;
  return <EditProfileScreen />;
}
