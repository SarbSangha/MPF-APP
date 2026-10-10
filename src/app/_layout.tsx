import { Stack } from 'expo-router';
import { I18nextProvider } from 'react-i18next';

import { QueryProvider } from '@/api/QueryProvider';
import { initCrashReporting, wrapRoot } from '@/lib/crash-reporting';
import { initI18n } from '@/lib/i18n';

// Before the first render: crash reporting catches startup errors; strings are ready.
initCrashReporting();
const i18n = initI18n();

// Theme, error boundary and toast providers arrive with the navigation shell (step 9).
function RootLayout() {
  return (
    <I18nextProvider i18n={i18n}>
      <QueryProvider>
        <Stack />
      </QueryProvider>
    </I18nextProvider>
  );
}

export default wrapRoot(RootLayout);
