import { Stack } from "expo-router";
import { HeaderBack } from "@/src/shared/ui/HeaderBack";
import { useNavigationColors } from "@/src/shared/theme/navigation";

/**
 * Stack di bawah tab Profil (pola yang sama dengan `app/(app)/trip/`).
 *
 * Header ditampilkan di sini: layar Setelan dimasuki dari satu baris di daftar Profil,
 * dan tanpa judul + tombol kembali tak ada jalan keluar selain gestur yang tidak semua
 * perangkat punya.
 *
 * Maksud itu sempat TIDAK tercapai (diperbaiki 22 Agu 2026): Setelan dimasuki langsung
 * dari tab, jadi ia layar PERTAMA stack ini dan react-navigation tak menggambar panah
 * kembali untuknya — persis keadaan yang hendak dihindari kalimat di atas. `HeaderBack`
 * memasangnya sendiri.
 */
export default function ProfileStackLayout() {
  // Tanpa ini header stack tampil PUTIH di tema gelap — lihat `shared/theme/navigation.ts`.
  const { headerStyle, headerTintColor } = useNavigationColors();

  return (
    <Stack
      screenOptions={{
        headerShown: true,
        headerStyle,
        headerTintColor,
        headerLeft: () => <HeaderBack />,
      }}
    >
      <Stack.Screen name="settings" options={{ title: "Setelan" }} />
    </Stack>
  );
}
