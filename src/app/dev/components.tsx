import { Redirect, useLocalSearchParams } from 'expo-router';

import { StyleGuideScreen } from '@/features/dev/style-guide/StyleGuideScreen';

/**
 * Living style guide (development builds only). Deep-linkable for screenshots:
 *   mypropertyfact-dev://dev/components?scheme=dark
 * Sprint 0 direction screenshots are kept in docs/design/directions.
 */
export default function DevComponentsRoute() {
  const { scheme } = useLocalSearchParams<{ scheme?: string }>();
  if (!__DEV__) return <Redirect href="/" />;
  // Keyed so a deep link with a new scheme applies it
  return <StyleGuideScreen key={scheme} initialScheme={scheme} />;
}
