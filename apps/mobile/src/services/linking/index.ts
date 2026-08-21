import { Linking, Platform } from "react-native";

/**
 * Membuka aplikasi LAIN dari dalam aplikasi ini — penelepon dan peta.
 *
 * Ditaruh di `services/`, bukan di layar, karena isinya bukan tampilan melainkan
 * perbedaan platform: skema URL peta di iOS dan Android tidak sama, dan keduanya bisa
 * gagal dibuka pada perangkat yang tidak punya aplikasinya. Aturan sebanyak itu di dalam
 * komponen akan disalin ke layar berikutnya dengan satu cabang yang terlewat.
 *
 * Ketiganya mengembalikan `boolean`, tidak melempar: "tidak ada aplikasi yang bisa
 * menanganinya" adalah jawaban, bukan kerusakan, dan pemanggil butuh bisa mengatakannya
 * kepada pengguna dalam kalimat biasa.
 */

/** Buka satu URL; `false` bila sistem menolaknya. Tak pernah melempar. */
async function coba(url: string): Promise<boolean> {
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}

/**
 * Panggil nomor telepon.
 *
 * `canOpenURL` SENGAJA tidak dipakai untuk `tel:`. Di Android ia menjawab `false` bila
 * skemanya tidak didaftarkan di `<queries>` manifest, sehingga pemeriksaan itu justru
 * memblokir panggilan yang sebenarnya bisa berjalan. Yang dipakai adalah percobaan
 * langsung — kegagalannya tertangkap dan dilaporkan.
 *
 * Spasi, tanda hubung, dan tanda kurung dibuang: "(0651) 21-345" sah sebagai catatan
 * manusia tetapi bukan URL yang sah, dan sebagian dialer menolaknya diam-diam.
 */
export async function telepon(nomor: string): Promise<boolean> {
  const bersih = nomor.replace(/[^\d+]/g, "");
  if (!bersih) return false;
  return coba(`tel:${bersih}`);
}

/**
 * Buka rute navigasi ke sepasang koordinat.
 *
 * Tiga lapis, dicoba berurutan:
 *
 * 1. Skema asli platform — `maps://?daddr=` (iOS, Apple Maps) atau `geo:` dengan `q=`
 *    berlabel (Android). Ini yang langsung membuka aplikasi peta yang sudah dipasang.
 * 2. `http://maps.apple.com/?daddr=` di iOS — universal link yang tetap mendarat di Apple
 *    Maps bahkan bila skema aslinya ditolak.
 * 3. Google Maps di web (`.../dir/?api=1&destination=`) — bekerja di mana pun ada peramban,
 *    dan di Android justru dialihkan ke aplikasi Google Maps oleh app-link-nya sendiri.
 *
 * `canOpenURL` dipakai di sini (berbeda dari `tel:` di atas) karena jatuh-baliknya MEMANG
 * ada: bila jawabannya `false` — entah karena aplikasinya tidak ada atau karena skemanya
 * tak terdaftar di `<queries>` — lapisan berikutnya tetap membuka peta yang benar. Yang
 * hilang hanya kesempatan memakai aplikasi asli, bukan fiturnya.
 */
export async function navigasiKe(
  latitude: number,
  longitude: number,
  label?: string,
): Promise<boolean> {
  const titik = `${latitude},${longitude}`;
  const nama = encodeURIComponent(label ?? "Tujuan");

  const asli =
    Platform.OS === "ios"
      ? `maps://?daddr=${titik}&q=${nama}`
      : `geo:${titik}?q=${titik}(${nama})`;

  const cadangan =
    Platform.OS === "ios"
      ? `http://maps.apple.com/?daddr=${titik}`
      : `https://www.google.com/maps/dir/?api=1&destination=${titik}`;

  try {
    if (await Linking.canOpenURL(asli)) {
      if (await coba(asli)) return true;
    }
  } catch {
    // `canOpenURL` sendiri bisa melempar pada skema yang tak dikenal — perlakukan sama
    // dengan jawaban "tidak bisa", lalu turun ke lapisan berikutnya.
  }

  return coba(cadangan);
}
