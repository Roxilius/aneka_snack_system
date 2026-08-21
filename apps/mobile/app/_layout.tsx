import "../global.css";
import { useEffect, useState } from "react";
import { View, Text, ActivityIndicator } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AppProviders } from "@/src/providers";
import { useDatabaseMigrations, seedMockData, reconcileOnStart } from "@/src/bootstrap";
import { installAuthHandlers, restoreSession } from "@/src/features/auth";
import { useAppFonts } from "@/src/shared/theme/fonts";
import { useThemeBootstrap } from "@/src/shared/theme/color-scheme";
import { useTextScaleBootstrap } from "@/src/shared/theme/text-scale";
import { useAutoSyncBootstrap } from "@/src/shared/settings/auto-sync";

/**
 * Shell root (route tipis): migrasi DB → seed (mock) → daftarkan handler auth → pulihkan
 * sesi → render providers + Stack. Logic ada di `src/`, bukan di sini (aturan arah dependensi).
 */
export default function RootLayout() {
  const { success, error } = useDatabaseMigrations();
  const [ready, setReady] = useState(false);
  const fontsLoaded = useAppFonts();
  // Ketiga preferensi dibaca SEBELUM render pertama. Tema mencegah kedip terang→gelap;
  // ukuran teks mencegah seluruh layar melompat sesaat setelah tampil; sinkron otomatis
  // dibaca lebih dulu supaya siklus sync pertama tidak berjalan melawan setelan pengguna.
  const themeReady = useThemeBootstrap();
  const textScaleReady = useTextScaleBootstrap();
  const autoSyncReady = useAutoSyncBootstrap();

  useEffect(() => {
    if (!success) return;
    seedMockData();
    installAuthHandlers();
    restoreSession()
      .then(() => reconcileOnStart())
      .finally(() => setReady(true));
  }, [success]);

  if (error) {
    return (
      <View className="flex-1 items-center justify-center bg-background p-6">
        <Text className="text-danger">Gagal migrasi DB: {error.message}</Text>
      </View>
    );
  }

  if (!success || !ready || !fontsLoaded || !themeReady || !textScaleReady || !autoSyncReady) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <AppProviders>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(app)" />
      </Stack>
    </AppProviders>
  );
}
