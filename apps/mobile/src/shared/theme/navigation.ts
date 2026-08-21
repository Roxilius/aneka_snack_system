import { useColorScheme } from "nativewind";
import { semanticColors } from "@anekasnack/theme";

/**
 * Warna untuk komponen NAVIGATOR (bar tab & header react-navigation).
 *
 * Ada karena react-navigation tidak membaca kelas NativeWind — ia hanya menerima NILAI
 * warna lewat `screenOptions`. Nilainya diambil dari `semanticColors`, sumber yang SAMA
 * yang menurunkan kelas-kelas token itu, sehingga larangan "jangan hardcode hex" tetap
 * dipatuhi: tidak ada satu pun warna yang diketik ulang di lapisan app.
 *
 * Dipakai KETIGA navigator (tab, stack Trip, stack Profil). Sebelum ini hanya bar tab
 * yang bertema, dan akibatnya header stack tampil PUTIH di tema gelap — satu-satunya
 * permukaan terang di layar yang seluruhnya gelap, dan pengguna membacanya sebagai layar
 * yang gagal dimuat, bukan sebagai header.
 */
export function useNavigationColors(): {
  headerStyle: { backgroundColor: string };
  headerTintColor: string;
  tabBarActiveTintColor: string;
  tabBarInactiveTintColor: string;
  tabBarStyle: { backgroundColor: string; borderTopColor: string };
} {
  const { colorScheme } = useColorScheme();
  const warna = semanticColors[colorScheme === "dark" ? "dark" : "light"];

  return {
    headerStyle: { backgroundColor: warna.card },
    headerTintColor: warna.foreground,
    tabBarActiveTintColor: warna.primary,
    tabBarInactiveTintColor: warna.mutedForeground,
    tabBarStyle: { backgroundColor: warna.card, borderTopColor: warna.border },
  };
}
