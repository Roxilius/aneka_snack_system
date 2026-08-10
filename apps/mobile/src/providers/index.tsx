import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

/**
 * Provider global app: gesture + safe-area.
 *
 * React Query SENGAJA tidak dipasang. App ini offline-first: sumber kebenaran baca
 * adalah cache SQLite yang dibaca reaktif (`useLiveQuery`), dan tulis lewat outbox —
 * bukan cache-server-di-memori. Memasang QueryClient yang tak dipakai hanya menjanjikan
 * cache kedua dan mengaburkan mana yang berwenang saat layar baru ditulis.
 *
 * Bila kelak ada jalur baca ONLINE murni (mis. laporan yang tak perlu tersedia offline),
 * pasang kembali di sini bersama aturan eksplisit soal pembagian wewenangnya.
 */
export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>{children}</SafeAreaProvider>
    </GestureHandlerRootView>
  );
}