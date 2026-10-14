import { Redirect } from 'expo-router';
import { FEATURES } from '@/config/features';
import { NotificationsScreen } from '@/features/notifications/NotificationsScreen';

export default function NotificationsRoute() {
  // Not in this build's scope (src/config/features.ts): links land on Home
  if (!FEATURES.push) return <Redirect href="/" />;
  return <NotificationsScreen />;
}
