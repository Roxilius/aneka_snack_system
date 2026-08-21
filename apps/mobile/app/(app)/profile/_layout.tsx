import { Stack } from "expo-router";
import { useNavigationColors } from "@/src/shared/theme/navigation";

/**
 * Stack di bawah tab Profil (pola yang sama dengan `app/(app)/trip/`).
 *
 * Header ditampilkan di sini: layar Setelan dimasuki dari satu baris di daftar Profil,
 * dan tanpa judul + tombol kembali tak ada jalan keluar selain gestur yang tidak semua
 * perangkat punya.
 */
export default function ProfileStackLayout() {
  // Tanpa ini header stack tampil PUTIH di tema gelap — lihat `shared/theme/navigation.ts`.
  const { headerStyle, headerTintColor } = useNavigationColors();

  return (
    <Stack
      screenOptions={{ headerShown: true, headerBackTitle: "Profil", headerStyle, headerTintColor }}
    >
      <Stack.Screen name="settings" options={{ title: "Setelan" }} />
    </Stack>
  );
}
