import { useLocalSearchParams } from 'expo-router';

import { OwnerListingsScreen } from '@/features/owner-listings/OwnerListingsScreen';

/** /properties?type=Commercial&city=Noida — properties posted by owners and brokers */
export default function OwnerListingsRoute() {
  const { type, city } = useLocalSearchParams<{ type?: string; city?: string }>();
  return (
    <OwnerListingsScreen
      initial={{
        type: type === 'Residential' || type === 'Commercial' ? type : undefined,
        city: city?.trim() || undefined,
      }}
    />
  );
}
