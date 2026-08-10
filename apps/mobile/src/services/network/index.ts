import NetInfo from "@react-native-community/netinfo";

/** Pemicu sync: pantau konektivitas. Titik isolasi @react-native-community/netinfo. */
export function subscribeConnectivity(onChange: (online: boolean) => void): () => void {
  return NetInfo.addEventListener((state) => {
    onChange(Boolean(state.isConnected && state.isInternetReachable !== false));
  });
}

export async function isOnline(): Promise<boolean> {
  const state = await NetInfo.fetch();
  return Boolean(state.isConnected && state.isInternetReachable !== false);
}
