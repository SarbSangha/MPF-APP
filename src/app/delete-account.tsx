import { Redirect } from 'expo-router';
import { FEATURES } from '@/config/features';
import { DeleteAccountScreen } from '@/features/auth/DeleteAccountScreen';

export default function DeleteAccountRoute() {
  // Not in this build's scope (src/config/features.ts): links land on Home
  if (!FEATURES.accounts) return <Redirect href="/" />;
  return <DeleteAccountScreen />;
}
