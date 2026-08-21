import { Stack } from "expo-router";
import { useNavigationColors } from "@/src/shared/theme/navigation";

/**
 * Stack pekerjaan lapangan, di bawah tab Trip.
 *
 * Header ditampilkan di sini (tab-nya sendiri tidak): keenam layar ini dimasuki dari satu
 * daftar, dan tanpa judul + tombol kembali sales kehilangan jejak sedang berada di mana.
 *
 * Judulnya ditulis SATU PER SATU. Tanpa `title`, expo-router memakai nama berkas ("topup",
 * "titip") sebagai judul header — nama teknis dalam bahasa Inggris di layar yang seluruh
 * isinya bahasa Indonesia.
 */
export default function TripStackLayout() {
  // Tanpa ini header stack tampil PUTIH di tema gelap — lihat `shared/theme/navigation.ts`.
  const { headerStyle, headerTintColor } = useNavigationColors();

  return (
    <Stack
      screenOptions={{ headerShown: true, headerBackTitle: "Trip", headerStyle, headerTintColor }}
    >
      <Stack.Screen name="outlets" options={{ title: "Rencana kunjungan" }} />
      <Stack.Screen name="van-stock" options={{ title: "Muatan van" }} />
      <Stack.Screen name="expenses" options={{ title: "Biaya trip" }} />
      <Stack.Screen name="topup" options={{ title: "Ajukan top-up" }} />
      <Stack.Screen name="cargo" options={{ title: "Ambil cargo" }} />
      <Stack.Screen name="titip" options={{ title: "Titipan" }} />
    </Stack>
  );
}
