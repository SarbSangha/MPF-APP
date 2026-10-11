import { useFonts } from 'expo-font';

import { fontFamily } from '@/theme';

/**
 * Inter 4.1 (SIL Open Font License), static weights from rsms/inter. Loaded at start-up; the
 * splash screen stays up until they're ready so text never re-flows.
 * TODO(release): embed with the expo-font config plugin to skip the runtime load.
 */
export function useAppFonts(): boolean {
  const [loaded, error] = useFonts({
    [fontFamily.regular]: require('../../../assets/fonts/Inter-Regular.ttf'),
    [fontFamily.medium]: require('../../../assets/fonts/Inter-Medium.ttf'),
    [fontFamily.semibold]: require('../../../assets/fonts/Inter-SemiBold.ttf'),
    [fontFamily.bold]: require('../../../assets/fonts/Inter-Bold.ttf'),
  });
  // On a load error, carry on with the system font rather than blocking the app
  return loaded || Boolean(error);
}
