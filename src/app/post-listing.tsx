import { Redirect } from 'expo-router';
import { FEATURES } from '@/config/features';
import { ListingWizardScreen } from '@/features/post-property/ListingWizardScreen';

/** The Post Property wizard (full screen, over the tabs). The Post tab is its landing page. */
export default function PostListingRoute() {
  // Not in this build's scope (src/config/features.ts): links land on Home
  if (!FEATURES.postProperty) return <Redirect href="/" />;
  return <ListingWizardScreen />;
}
