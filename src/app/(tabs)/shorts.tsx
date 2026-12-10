import { useLocalSearchParams } from 'expo-router';

import { ShortsScreen } from '@/features/shorts/ShortsScreen';

/** Shorts tab; /shorts?start=eden opens it at one short (Home's MPF Shorts tiles) */
export default function ShortsTab() {
  const { start } = useLocalSearchParams<{ start?: string }>();
  // A new start (another tile tapped on Home) reopens the feed at that short
  return <ShortsScreen key={start ?? 'first'} startId={start} />;
}
