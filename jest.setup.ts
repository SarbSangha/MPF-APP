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

// FlashList renders through native measurement. Its bundled jestSetup maps it to a RecyclerView
// export this version doesn't have, so use React Native's FlatList (same core props) in tests.
jest.mock('@shopify/flash-list', () => ({
  ...jest.requireActual('@shopify/flash-list'),
  FlashList: require('react-native').FlatList,
}));

// @gorhom/bottom-sheet's official mock renders sheet content but not the pinned footer
// (footerComponent), where "Show N projects" lives — render that too.
jest.mock('@gorhom/bottom-sheet', () => {
  const React = require('react');
  const mock = require('@gorhom/bottom-sheet/mock');
  class BottomSheetModal extends mock.BottomSheetModal {
    render() {
      const footer = this.props.footerComponent;
      return React.createElement(
        React.Fragment,
        null,
        super.render(),
        footer ? footer({ animatedFooterPosition: { value: 0 } }) : null,
      );
    }
  }
  return {
    ...mock,
    BottomSheetModal,
    BottomSheetFooter: ({ children }: { children: React.ReactNode }) => children,
  };
});
