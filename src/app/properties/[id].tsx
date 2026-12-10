import { useLocalSearchParams } from 'expo-router';

import { ownerListingIdFromSlug } from '@/api/domain/owner-listings';
import { OwnerListingScreen } from '@/features/owner-listings/OwnerListingScreen';

/** /properties/177 (or the website's /properties/{title}-177) — one owner / broker listing */
export default function OwnerListingRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <OwnerListingScreen id={ownerListingIdFromSlug(String(id ?? '')) ?? String(id ?? '')} />;
}
