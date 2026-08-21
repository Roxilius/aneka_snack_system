import { Tabs } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useNavigationColors } from "@/src/shared/theme/navigation";

/**
 * Shell tab = lapisan app → boleh mengomposisi lintas feature (screen tidak boleh).
 *
 * Urutan tab = urutan pertanyaan sales dalam satu hari kerja.
 *
 * "Beranda" di DEPAN karena ia satu-satunya layar yang menjawab "bagaimana keadaan saya
 * sekarang" — trip yang berjalan, angka yang terkumpul, sisa outlet, piutang, dan berapa
 * mutasi yang belum terkirim. Tab pertama adalah layar yang terbuka saat aplikasi
 * dinyalakan, dan yang paling sering dibutuhkan begitu dibuka adalah posisi hari itu.
 *
 * Tab "Trip" adalah PINTU MASUK, bukan layar sejajar: keempat pekerjaan lapangan (biaya,
 * top-up, cargo, titipan) hidup sebagai stack di bawahnya. Menjadikan masing-masing tab
 * tersendiri membuat bar tab tujuh kolom di layar 390px — dan menyembunyikan fakta bahwa
 * keempatnya hanya berarti dalam konteks satu trip.
 *
 * **Tab "Produk" DIHAPUS** (keputusan owner). Katalog bukan layar berdiri sendiri: daftar
 * produk hanya berarti di dalam alur yang memakainya — top-up, titip, dan kelak penjualan
 * ke outlet. Tabel `products` tetap diisi `/sync/pull` dan tetap dibaca `ProductPicker`;
 * yang hilang hanya layar telusur yang tak menuju ke mana-mana.
 *
 * **Tombol Keluar TIDAK lagi di `headerRight` setiap tab.** Aksi yang memutus sesi dan
 * menghapus token tidak boleh menempati sudut yang sama di keempat layar harian; ia
 * pindah ke tab Profil, satu-satunya tempat yang memang tentang akun.
 *
 * `tabBarIcon` WAJIB diisi: tanpa itu expo-router memajang ikon bawaan yang sama untuk
 * semua tab, dan bar tab kehilangan satu-satunya pembeda yang bisa dikenali sekilas.
 */
/**
 * Warna & ukuran datang DARI navigator (ikut keadaan aktif/nonaktif dan tema), jadi
 * keduanya diteruskan lewat prop `color`/`size` — bukan lewat kelas token seperti di
 * layar biasa. Ini satu-satunya tempat di aplikasi ini yang bekerja begitu.
 *
 * Keempatnya didefinisikan di LUAR komponen: render prop yang dibuat ulang tiap render
 * membuat bar tab merender ulang seluruh ikonnya tanpa ada yang berubah.
 */
type TabIconProps = { color: string; size: number };

const IkonBeranda = ({ color, size }: TabIconProps) => (
  <Feather name="home" size={size} color={color} />
);
const IkonTrip = ({ color, size }: TabIconProps) => (
  <Feather name="truck" size={size} color={color} />
);
const IkonSinkron = ({ color, size }: TabIconProps) => (
  <Feather name="refresh-cw" size={size} color={color} />
);
const IkonProfil = ({ color, size }: TabIconProps) => (
  <Feather name="user" size={size} color={color} />
);

export default function TabsLayout() {
  // Warna navigator (bar tab + header) — lihat `shared/theme/navigation.ts` untuk alasan
  // kenapa ia berupa NILAI, bukan kelas token seperti di layar biasa.
  const warna = useNavigationColors();

  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        ...warna,
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Beranda", tabBarIcon: IkonBeranda }} />
      <Tabs.Screen name="trip" options={{ title: "Trip", tabBarIcon: IkonTrip }} />
      <Tabs.Screen name="sync" options={{ title: "Sinkron", tabBarIcon: IkonSinkron }} />
      <Tabs.Screen name="profile" options={{ title: "Profil", tabBarIcon: IkonProfil }} />
    </Tabs>
  );
}
