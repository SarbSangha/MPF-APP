import { Redirect, Stack, useLocalSearchParams } from 'expo-router';

import { DesignPreviewScreen } from '@/features/dev/design-preview/DesignPreviewScreen';

/**
 * Living style guide (development builds only). Sprint 0: compares the three design
 * directions. Deep-linkable for screenshots:
 *   mypropertyfact-dev://dev/components?direction=clarity&scheme=dark
 */
export default function DevComponentsRoute() {
  const { direction, scheme } = useLocalSearchParams<{ direction?: string; scheme?: string }>();
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      {/* Keyed so a deep link with new params starts from those params */}
      <DesignPreviewScreen
        key={`${direction}-${scheme}`}
        initialDirection={direction}
        initialScheme={scheme}
      />
    </>
  );
}
