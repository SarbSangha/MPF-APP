import { Redirect, useLocalSearchParams } from 'expo-router';

import { FEATURES } from '@/config/features';
import { ListingWizardScreen } from '@/features/post-property/ListingWizardScreen';

/**
 * The Post Property wizard (full screen, over the tabs). The Post tab is its landing page.
 * `?id=` edits a listing from My listings (or continues a draft saved to the account).
 */
export default function PostListingRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  // Not in this build's scope (src/config/features.ts): links land on Home
  if (!FEATURES.postProperty) return <Redirect href="/" />;
  return <ListingWizardScreen listingId={typeof id === 'string' && id ? id : undefined} />;
}
