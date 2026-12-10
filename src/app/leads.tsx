import { Redirect } from 'expo-router';

import { FEATURES } from '@/config/features';
import { LeadsScreen } from '@/features/post-property/LeadsScreen';

/** Buyer leads on the owner's / broker's listings (the website portal's Leads page) */
export default function LeadsRoute() {
  if (!FEATURES.postProperty) return <Redirect href="/" />;
  return <LeadsScreen />;
}
