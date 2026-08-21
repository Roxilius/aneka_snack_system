import * as Location from "expo-location";

/**
 * Titik isolasi LOKASI (GPS) — pola yang sama persis dengan `services/camera` dan driver
 * SQLite: `expo-location` hanya boleh diimpor dari berkas ini, ditegakkan lint
 * (`no-restricted-imports` di `eslint.config.js`), bukan sekadar disepakati.
 *
 * Gunanya bukan teoretis. Modul lokasi adalah kandidat swap yang nyata (bare RN, layanan
 * lokasi Huawei di perangkat tanpa Google Play), dan begitu lima layar memanggil
 * `Location.getCurrentPositionAsync` sendiri-sendiri, seam-nya tinggal komentar.
 *
 * Yang keluar dari berkas ini adalah bentuk MILIK APLIKASI, bukan tipe `expo-location`:
 * pemakainya hanya pernah butuh sepasang koordinat dan satu kata tentang izin. `Location
 * Object` membawa kecepatan, ketinggian, dan arah — bila itu bocor ke layar, penggantinya
 * kelak harus meniru bentuk yang tak pernah dipakai siapa pun.
 */

/** Sepasang koordinat — bentuk yang sama dengan `latitude`/`longitude` milik Outlet. */
export interface Koordinat {
  latitude: number;
  longitude: number;
}

/**
 * Keadaan izin, dan ketiganya BERBEDA maknanya bagi layar:
 *
 * - `diizinkan` — posisi bisa dibaca.
 * - `belum-ditanya` — izin belum pernah diminta; bertanya masih mungkin.
 * - `ditolak` — pengguna menolak. **Bukan galat**: layar tetap bekerja tanpa jarak, dan
 *   MENGATAKAN bahwa izinnya belum diberikan alih-alih memajang layar merah atau, lebih
 *   buruk, diam. Meminta ulang berkali-kali tidak akan mengubah jawabannya.
 * - `mati` — izinnya ada tetapi layanan lokasi perangkat dimatikan. Dipisah karena yang
 *   harus dilakukan pengguna berbeda: menyalakan GPS, bukan memberi izin.
 */
export type StatusIzinLokasi = "diizinkan" | "belum-ditanya" | "ditolak" | "mati";

function terjemahkanIzin(
  status: Location.PermissionStatus,
  bisaDitanyaLagi: boolean,
): StatusIzinLokasi {
  if (status === Location.PermissionStatus.GRANTED) return "diizinkan";
  // `canAskAgain` memisahkan "belum pernah ditanya" dari "sudah ditolak permanen".
  // Tanpa itu keduanya tampak sama, dan layar akan terus menawarkan tombol yang di
  // Android tidak lagi memunculkan dialog apa pun.
  if (status === Location.PermissionStatus.UNDETERMINED || bisaDitanyaLagi) {
    return "belum-ditanya";
  }
  return "ditolak";
}

/** Keadaan izin SAAT INI, tanpa memunculkan dialog apa pun. */
export async function statusIzinLokasi(): Promise<StatusIzinLokasi> {
  const { status, canAskAgain } = await Location.getForegroundPermissionsAsync();
  return terjemahkanIzin(status, canAskAgain);
}

/** Minta izin (memunculkan dialog sistem bila memang masih mungkin). */
export async function mintaIzinLokasi(): Promise<StatusIzinLokasi> {
  const { status, canAskAgain } = await Location.requestForegroundPermissionsAsync();
  return terjemahkanIzin(status, canAskAgain);
}

/**
 * Posisi sekarang, atau alasan mengapa tidak ada.
 *
 * Mengembalikan hasil, bukan melempar: ketiadaan posisi adalah keadaan LAZIM di sini
 * (izin ditolak, GPS mati, di dalam gudang beton), dan pemanggil yang harus membungkus
 * setiap panggilan dalam `try/catch` akan cepat menyamakan semuanya menjadi "gagal" —
 * padahal yang perlu dikatakan ke sales berbeda-beda.
 *
 * `Balanced` (± ratusan meter), bukan `High`: yang ditanyakan layar adalah "outlet mana
 * yang paling dekat dari sini", dan ketelitian meteran menuntut fix GPS yang bisa
 * memakan puluhan detik sambil menguras baterai yang harus bertahan seharian di jalan.
 */
export async function posisiSekarang(): Promise<
  { ok: true; koordinat: Koordinat } | { ok: false; sebab: StatusIzinLokasi }
> {
  const izin = await statusIzinLokasi();
  if (izin !== "diizinkan") return { ok: false, sebab: izin };

  if (!(await Location.hasServicesEnabledAsync())) return { ok: false, sebab: "mati" };

  try {
    const posisi = await Location.getCurrentPositionAsync({
      accuracy: Location.LocationAccuracy.Balanced,
    });
    return {
      ok: true,
      koordinat: {
        latitude: posisi.coords.latitude,
        longitude: posisi.coords.longitude,
      },
    };
  } catch {
    // Fix gagal (di dalam bangunan, GPS baru dinyalakan). Dilaporkan sebagai "mati"
    // alih-alih dilempar: bagi layar, tak ada bedanya dengan layanan yang tidak siap.
    return { ok: false, sebab: "mati" };
  }
}
