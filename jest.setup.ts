// Global test setup. Feature-specific mocks belong next to their tests.

// react-native-mmkv eagerly loads the native Nitro module on import, which does not exist in
// Jest. Swap in MMKV's own in-memory implementation (that file has no native imports).
jest.mock('react-native-mmkv', () => {
  const { createMockMMKV } = jest.requireActual(
    'react-native-mmkv/lib/createMMKV/createMockMMKV',
  ) as typeof import('react-native-mmkv/lib/createMMKV/createMockMMKV');
  return { createMMKV: createMockMMKV };
});
