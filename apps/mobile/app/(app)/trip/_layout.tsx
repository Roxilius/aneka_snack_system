import { Stack } from "expo-router";
import { HeaderBack } from "@/src/shared/ui/HeaderBack";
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
      screenOptions={{
        headerShown: true,
        headerStyle,
        headerTintColor,
        /*
         * Tombol kembali dipasang SENDIRI — lihat `HeaderBack`. Keenam layar di bawah ini
         * dimasuki langsung dari tab (kartu di tab Trip, pintasan di Beranda), sehingga
         * masing-masing menjadi layar PERTAMA stack ini dan tak mendapat panah bawaan.
         * Yang kebagian hanya layar kunjungan, satu-satunya yang didorong di atas layar lain.
         */
        headerLeft: () => <HeaderBack />,
      }}
    >
      <Stack.Screen name="outlets" options={{ title: "Rencana kunjungan" }} />
      <Stack.Screen name="outlet-baru" options={{ title: "Outlet Baru" }} />
      <Stack.Screen name="van-stock" options={{ title: "Muatan van" }} />
      <Stack.Screen name="expenses" options={{ title: "Biaya trip" }} />
      <Stack.Screen name="topup" options={{ title: "Ajukan top-up" }} />
      <Stack.Screen name="cargo" options={{ title: "Ambil cargo" }} />
      <Stack.Screen name="titip" options={{ title: "Titipan" }} />
      {/* "Pembayaran", bukan "Tagih piutang": yang dicatat di sini adalah uang yang MASUK,
          dan judul yang menyebut penagihan membuatnya terbaca sebagai daftar tunggakan
          belaka — padahal layarnya memang mencatat penerimaan. */}
      <Stack.Screen name="payments" options={{ title: "Pembayaran" }} />
      {/* Cacat yang sama dengan `activity/swap` di bawah: tanpa baris ini headernya berbunyi
          "walk-in". Ejaannya menyamai judul bagian di layarnya sendiri ("Penjualan di van"). */}
      <Stack.Screen name="walk-in" options={{ title: "Penjualan di van" }} />
      {/* Judulnya "Kunjungan", bukan nama outletnya: nama panjang terpotong di bar atas
          ponsel kecil, dan potongan nama toko terbaca seperti data yang rusak. */}
      <Stack.Screen name="activity/[outletId]" options={{ title: "Kunjungan" }} />
      <Stack.Screen name="activity/check-in" options={{ title: "Check-in" }} />
      <Stack.Screen name="activity/balance" options={{ title: "Balance stock" }} />
      {/* Tanpa baris ini headernya berbunyi "activity/swap" — nama BERKAS, dan satu-satunya
          layar rantai kunjungan yang sempat kelewat didaftarkan. Ejaannya menyamai pil
          roadmap-nya ("Swap"), sebab nama yang berbeda di dua tempat membuat sales mengira
          keduanya langkah berbeda. Urutan barisnya pun mengikuti rantai: Swap mendahului
          Stock in slip (30 Agu 2026). */}
      <Stack.Screen name="activity/swap" options={{ title: "Swap" }} />
      <Stack.Screen name="activity/slip" options={{ title: "Stock in slip" }} />
      <Stack.Screen name="activity/payment" options={{ title: "Pembayaran" }} />
      {/* "Checkout", bukan "Tutup kunjungan": judul header menyebut TEMPAT, sedangkan
          kalimat perintah adalah milik tombolnya. Ejaannya sama dengan pil roadmap-nya —
          nama yang berbeda di dua tempat membuat sales mengira keduanya langkah berbeda. */}
      <Stack.Screen name="activity/checkout" options={{ title: "Checkout" }} />
      {/* "Riwayat kunjungan", bukan "Riwayat": layar ini berlingkup SATU kunjungan, dan
          judul yang lebih pendek menjanjikan seluruh riwayat outlet — yang memang ada di
          tempat lain. */}
    </Stack>
  );
}
