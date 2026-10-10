import { Stack } from 'expo-router';

import { QueryProvider } from '@/api/QueryProvider';

// Sprint 0 foundation shell. Theme, i18n, error boundary and toast providers arrive in step 9.
export default function RootLayout() {
  return (
    <QueryProvider>
      <Stack />
    </QueryProvider>
  );
}
