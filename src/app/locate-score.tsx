import { useLocalSearchParams } from 'expo-router';

import { LocateScoreScreen } from '@/features/tools/LocateScoreScreen';

/** /locate-score?city=noida&locality=Sector%20150 (the website's /locate-score) */
export default function LocateScoreRoute() {
  const { city, locality } = useLocalSearchParams<{ city?: string; locality?: string }>();
  return <LocateScoreScreen initialCity={city} initialLocality={locality} />;
}
