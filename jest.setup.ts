// Global test setup. Feature-specific mocks belong next to their tests.

// react-native-mmkv eagerly loads the native Nitro module on import, which does not exist in
// Jest. Swap in MMKV's own in-memory implementation (that file has no native imports).
jest.mock('react-native-mmkv', () => {
  const { createMockMMKV } = jest.requireActual(
    'react-native-mmkv/lib/createMMKV/createMockMMKV',
  ) as typeof import('react-native-mmkv/lib/createMMKV/createMockMMKV');
  return { createMMKV: createMockMMKV };
});

// Reanimated 4 runs on react-native-worklets, whose native runtime doesn't exist in Jest.
// Both libraries ship official mocks for this.
jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
require('react-native-reanimated').setUpTests();

// Safe-area insets (zero) without a native provider
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
