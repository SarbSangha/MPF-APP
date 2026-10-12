import { getLoadedFonts, useFonts } from 'expo-font';

import { fontFamily } from '@/theme';

/**
 * Inter 4.1 (SIL Open Font License), static weights from rsms/inter, embedded in the native app
 * by the expo-font config plugin (app.config.ts), so text renders in Inter from the first frame.
 */
const RUNTIME_FONTS = {
  [fontFamily.regular]: require('../../../assets/fonts/Inter-Regular.ttf'),
  [fontFamily.medium]: require('../../../assets/fonts/Inter-Medium.ttf'),
  [fontFamily.semibold]: require('../../../assets/fonts/Inter-SemiBold.ttf'),
  [fontFamily.bold]: require('../../../assets/fonts/Inter-Bold.ttf'),
};

/** True when this build has Inter embedded (any build made after Sprint 3). */
function fontsEmbedded(): boolean {
  try {
    const loaded = getLoadedFonts();
    return Object.keys(RUNTIME_FONTS).every((family) => loaded.includes(family));
  } catch {
    return false;
  }
}

const EMBEDDED = fontsEmbedded();

/**
 * Ready immediately when the fonts are embedded. Older development builds (without the plugin)
 * fall back to loading them at start-up; on a load error the app carries on with the system font.
 */
export function useAppFonts(): boolean {
  const [loaded, error] = useFonts(EMBEDDED ? {} : RUNTIME_FONTS);
  return EMBEDDED || loaded || Boolean(error);
}
