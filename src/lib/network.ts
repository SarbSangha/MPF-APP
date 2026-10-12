import * as Network from 'expo-network';

/**
 * Real connectivity (expo-network). "Offline" means the device reports no connection, or a
 * connection without internet (Android validates this; on iOS it equals isConnected). Unknown
 * (not reported yet) counts as online, so nothing is blocked on a guess.
 */
export function isOfflineState(state: Network.NetworkState | null | undefined): boolean {
  if (!state) return false;
  return state.isConnected === false || state.isInternetReachable === false;
}

/** Re-renders when connectivity changes. */
export function useIsOffline(): boolean {
  return isOfflineState(Network.useNetworkState());
}

/** One-off check, e.g. before sending a lead. Never throws. */
export async function isOffline(): Promise<boolean> {
  try {
    return isOfflineState(await Network.getNetworkStateAsync());
  } catch {
    return false;
  }
}

/** Calls back with true (online) / false (offline) on every change; returns an unsubscribe. */
export function subscribeToConnectivity(onChange: (online: boolean) => void): () => void {
  const subscription = Network.addNetworkStateListener((state) => onChange(!isOfflineState(state)));
  return () => subscription.remove();
}
