import { isOffline, isOfflineState, subscribeToConnectivity } from '../network';

const network = jest.requireMock<{
  __setNetworkState: (state: { isConnected?: boolean; isInternetReachable?: boolean }) => void;
}>('expo-network');

afterEach(() => network.__setNetworkState({ isConnected: true, isInternetReachable: true }));

describe('connectivity (expo-network)', () => {
  it('offline = no connection, or a connection without internet; unknown counts as online', () => {
    expect(isOfflineState({ isConnected: true, isInternetReachable: true })).toBe(false);
    expect(isOfflineState({ isConnected: false })).toBe(true);
    expect(isOfflineState({ isConnected: true, isInternetReachable: false })).toBe(true);
    expect(isOfflineState({})).toBe(false);
    expect(isOfflineState(null)).toBe(false);
  });

  it('one-off check and change subscription', async () => {
    expect(await isOffline()).toBe(false);
    const changes: boolean[] = [];
    const unsubscribe = subscribeToConnectivity((online) => changes.push(online));
    network.__setNetworkState({ isConnected: false, isInternetReachable: false });
    expect(await isOffline()).toBe(true);
    network.__setNetworkState({ isConnected: true, isInternetReachable: true });
    unsubscribe();
    network.__setNetworkState({ isConnected: false });
    expect(changes).toEqual([false, true]);
  });
});
