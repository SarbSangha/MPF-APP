import 'react-native-gesture-handler/jestSetup';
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

// FlashList renders through native measurement, and FlatList (VirtualizedList) schedules its own
// batched re-renders that can land after a test ends. In tests, render every item in a plain
// ScrollView with the same props: header, empty, footer, separators, refresh control, ref.
jest.mock('@shopify/flash-list', () => {
  const React = require('react');
  const { ScrollView, View } = require('react-native');
  const render = (Component: unknown) =>
    Component == null
      ? null
      : React.isValidElement(Component)
        ? Component
        : React.createElement(Component as React.ComponentType);
  const FlashList = React.forwardRef(function FlashList(
    props: {
      data?: readonly unknown[];
      renderItem: (info: { item: unknown; index: number }) => React.ReactNode;
      keyExtractor?: (item: unknown, index: number) => string;
      ListHeaderComponent?: unknown;
      ListEmptyComponent?: unknown;
      ListFooterComponent?: unknown;
      ItemSeparatorComponent?: unknown;
      refreshControl?: React.ReactElement;
    },
    ref: React.Ref<unknown>,
  ) {
    React.useImperativeHandle(ref, () => ({ scrollToOffset: () => {}, scrollToIndex: () => {} }));
    const data = props.data ?? [];
    return React.createElement(
      ScrollView,
      { refreshControl: props.refreshControl },
      render(props.ListHeaderComponent),
      data.length === 0 ? render(props.ListEmptyComponent) : null,
      ...data.map((item, index) =>
        React.createElement(
          View,
          { key: props.keyExtractor ? props.keyExtractor(item, index) : String(index) },
          index > 0 ? render(props.ItemSeparatorComponent) : null,
          props.renderItem({ item, index }),
        ),
      ),
      render(props.ListFooterComponent),
    );
  });
  return { ...jest.requireActual('@shopify/flash-list'), FlashList };
});

// The keyboard library's official mock (plain views, no native module)
jest.mock('react-native-keyboard-controller', () =>
  require('react-native-keyboard-controller/jest'),
);

// expo-notifications needs native modules; tests get a quiet stand-in (granted = false)
jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 3 },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(() => Promise.resolve(null)),
  getPermissionsAsync: jest.fn(() =>
    Promise.resolve({ granted: false, canAskAgain: true, status: 'undetermined' }),
  ),
  requestPermissionsAsync: jest.fn(() =>
    Promise.resolve({ granted: false, canAskAgain: false, status: 'denied' }),
  ),
  getExpoPushTokenAsync: jest.fn(() => Promise.reject(new Error('no FCM in tests'))),
  scheduleNotificationAsync: jest.fn(() => Promise.resolve('id')),
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getLastNotificationResponse: jest.fn(() => null),
}));

// expo-video plays through a native player. Tests get a stand-in player (one per source) whose
// starting status a test can set: jest.requireMock('expo-video').mockPlayer.status = 'error'
jest.mock('expo-video', () => {
  const React = require('react');
  const { View } = require('react-native');
  const mockPlayer = { status: 'loading', last: null as unknown };
  const useVideoPlayer = (source: unknown, setup?: (player: unknown) => void) => {
    // Like the real hook: one player per source, set up as it is created
    return React.useMemo(() => {
      const player = {
        source,
        status: mockPlayer.status,
        playing: false,
        loop: false,
        play: jest.fn(),
        pause: jest.fn(),
        replaceAsync: jest.fn(() => Promise.resolve()),
        addListener: jest.fn(() => ({ remove: jest.fn() })),
      };
      setup?.(player);
      mockPlayer.last = player;
      return player;
    }, [source]); // eslint-disable-line react-hooks/exhaustive-deps
  };
  const VideoView = (props: Record<string, unknown>) => React.createElement(View, props);
  return { mockPlayer, useVideoPlayer, VideoView };
});

// @react-native-community/slider is a native view; tests get a plain view with the same props
jest.mock('@react-native-community/slider', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Slider = (props: Record<string, unknown>) => React.createElement(View, props);
  return { __esModule: true, default: Slider };
});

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

// Ionicons loads its font asynchronously and re-renders when it arrives, which happens after
// tests finish ("not wrapped in act"). Render a plain element with the icon name instead.
jest.mock('@expo/vector-icons/Ionicons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  function Ionicons({ name, ...props }: { name: string }) {
    return React.createElement(Text, props, name);
  }
  Ionicons.glyphMap = new Proxy({}, { get: () => 0 });
  return { __esModule: true, default: Ionicons };
});

// react-native-zoom-toolkit's Gallery needs real gestures; tests get a pager stand-in that
// renders the current photo and exposes onIndexChange through a "gallery-pager" swipe event.
jest.mock('react-native-zoom-toolkit', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Gallery = React.forwardRef(function Gallery(
    props: {
      data: unknown[];
      renderItem: (item: unknown, index: number) => React.ReactNode;
      initialIndex?: number;
      onIndexChange?: (index: number) => void;
    },
    ref: React.Ref<unknown>,
  ) {
    const [index, setIndex] = React.useState(props.initialIndex ?? 0);
    React.useImperativeHandle(ref, () => ({ setIndex, reset: () => {}, getState: () => ({}) }));
    return React.createElement(
      View,
      {
        testID: 'gallery-pager',
        onSwipe: (next: number) => {
          setIndex(next);
          props.onIndexChange?.(next);
        },
      },
      props.renderItem(props.data[index], index),
    );
  });
  return {
    Gallery,
    fitContainer: (aspect: number, size: { width: number; height: number }) => ({
      width: size.width,
      height: size.width / aspect,
    }),
  };
});

// TanStack Query notifies components on a timer; run those updates inside act() so a request
// finishing mid-test (e.g. SEO copy below a list) doesn't log "not wrapped in act" under load.
{
  const { notifyManager } = require('@tanstack/react-query');
  const { act } = require('@testing-library/react-native');
  notifyManager.setNotifyFunction((callback: () => void) => {
    act(callback);
  });
}

// FlatList renders extra cells on a timer (virtualisation). Tests render every item at once
// instead, like the FlashList stand-in above, so nothing updates after an assertion.
jest.mock('react-native/Libraries/Lists/FlatList', () => {
  const React = require('react');
  const { ScrollView, View } = require('react-native');
  const FlatList = React.forwardRef(function FlatList(
    props: {
      data?: readonly unknown[] | null;
      renderItem: (info: { item: unknown; index: number }) => React.ReactNode;
      keyExtractor?: (item: unknown, index: number) => string;
      horizontal?: boolean;
      testID?: string;
    },
    ref: React.Ref<unknown>,
  ) {
    React.useImperativeHandle(ref, () => ({ scrollToIndex: () => {}, scrollToOffset: () => {} }));
    const data = props.data ?? [];
    return React.createElement(
      ScrollView,
      { horizontal: props.horizontal, testID: props.testID },
      data.map((item, index) =>
        React.createElement(
          View,
          { key: props.keyExtractor ? props.keyExtractor(item, index) : String(index) },
          props.renderItem({ item, index }),
        ),
      ),
    );
  });
  return { __esModule: true, default: FlatList };
});

// No test may write to the live API (src/api/write-guard.ts): non-GET requests to it are refused.
{
  const { installWriteGuard } = require('./src/api/write-guard');
  installWriteGuard();
}

// expo-network is a native module. Tests are online unless they call __setNetworkState.
jest.mock('expo-network', () => {
  const React = require('react');
  let state = { isConnected: true, isInternetReachable: true, type: 'WIFI' };

  const listeners = new Set<Function>();
  return {
    useNetworkState: () => {
      const [current, setCurrent] = React.useState(state);
      React.useEffect(() => {
        listeners.add(setCurrent);
        return () => {
          listeners.delete(setCurrent);
        };
      }, []);
      return current;
    },
    getNetworkStateAsync: async () => state,

    addNetworkStateListener: (listener: Function) => {
      listeners.add(listener);
      return { remove: () => listeners.delete(listener) };
    },
    __setNetworkState: (patch: object) => {
      state = { ...state, ...patch };
      listeners.forEach((listener) => listener(state));
    },
  };
});
