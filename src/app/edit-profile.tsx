import { Redirect } from 'expo-router';
import { FEATURES } from '@/config/features';
import { EditProfileScreen } from '@/features/profile/EditProfileScreen';

export default function EditProfileRoute() {
  // Not in this build's scope (src/config/features.ts): links land on Home
  if (!FEATURES.accounts) return <Redirect href="/" />;
  return <EditProfileScreen />;
}
